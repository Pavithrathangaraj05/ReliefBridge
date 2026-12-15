const Allocation = require('./allocation.model');
const Need = require('../needs/need.model');
const Resource = require('../resources/resource.model');
const { computeAvailabilityStatus } = require('../resources/resource.service');
const auditService = require('../audit/audit.service');
const notificationService = require('../notifications/notification.service');
const generateReference = require('../../utils/generateReference');
const { parsePagination } = require('../../utils/pagination');
const { runInTransaction, isTransactionSupported } = require('../../config/db');
const ApiError = require('../../utils/ApiError');

async function createAllocation(
  { needId, resourceId, allocatedQuantity, destination, notes, overrideReason, autoApprove },
  adminId,
  ipAddress = '',
  requestId = ''
) {
  const allocation = await runInTransaction(async (session) => {
    const needQuery = Need.findById(needId);
    if (session) needQuery.session(session);
    const need = await needQuery;

    if (!need || ['FULFILLED', 'CANCELLED'].includes(need.status)) {
      throw new ApiError(400, 'Need is not eligible for allocation');
    }

    const remainingUnallocatedNeed = Math.max(
      0,
      (need.requiredQuantity || 0) - (need.allocatedQuantity || 0)
    );
    if (allocatedQuantity > remainingUnallocatedNeed) {
      throw new ApiError(
        400,
        `Requested quantity (${allocatedQuantity}) exceeds remaining unallocated need (${remainingUnallocatedNeed})`
      );
    }

    const now = new Date();
    const updatedResource = await Resource.findOneAndUpdate(
      {
        _id: resourceId,
        availabilityStatus: { $in: ['AVAILABLE', 'PARTIAL'] },
        $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
        $expr: {
          $gte: [
            {
              $subtract: [
                '$verifiedQuantity',
                { $add: ['$reservedQuantity', '$allocatedQuantity'] },
              ],
            },
            allocatedQuantity,
          ],
        },
      },
      {
        $inc: { reservedQuantity: allocatedQuantity },
        $push: {
          stockMovements: {
            type: 'RESERVE',
            quantity: allocatedQuantity,
            notes: `Reserved for need ${need.itemName}`,
            actorId: adminId,
          },
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedResource) {
      throw new ApiError(
        400,
        'Insufficient available stock or resource is expired/unavailable'
      );
    }

    const updatedNeed = await Need.findOneAndUpdate(
      {
        _id: needId,
        status: { $in: ['OPEN', 'PARTIAL'] },
        $expr: {
          $gte: [
            { $subtract: ['$requiredQuantity', '$allocatedQuantity'] },
            allocatedQuantity,
          ],
        },
      },
      { $inc: { allocatedQuantity: allocatedQuantity } },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedNeed) {
      if (!isTransactionSupported()) {
        await Resource.updateOne(
          { _id: resourceId },
          {
            $inc: { reservedQuantity: -allocatedQuantity },
            $push: {
              stockMovements: {
                type: 'RELEASE_RESERVATION',
                quantity: allocatedQuantity,
                notes: 'Rollback reservation due to concurrent need allocation',
                actorId: adminId,
              },
            },
          }
        );
      }
      throw new ApiError(400, 'Need unallocated quantity changed concurrently');
    }

    updatedResource.availabilityStatus = computeAvailabilityStatus(updatedResource);
    await updatedResource.save(session ? { session } : undefined);

    const allocationCode = generateReference('ALC');
    const doc = {
      allocationCode,
      incidentId: need.incidentId,
      needId: need._id,
      resourceId: updatedResource._id,
      allocatedQuantity,
      status: 'PROPOSED',
      destination: destination || need.location?.address || '',
      notes: notes || '',
      overrideReason: overrideReason || '',
    };

    let created;
    if (session) {
      const [item] = await Allocation.create([doc], { session });
      created = item;
    } else {
      created = await Allocation.create(doc);
    }

    await auditService.recordAudit(
      {
        actorId: adminId,
        actorType: 'ADMIN',
        action: 'ALLOCATION_CREATED',
        entityType: 'Allocation',
        entityId: created._id,
        after: {
          allocationCode,
          needId: need._id,
          resourceId: updatedResource._id,
          allocatedQuantity,
          overrideReason,
        },
        ipAddress,
        requestId,
      },
      session
    );

    return created;
  });

  if (autoApprove) {
    return approveAllocation(allocation._id, adminId, ipAddress, requestId);
  }
  return allocation;
}

async function approveAllocation(id, adminId, ipAddress = '', requestId = '') {
  const result = await runInTransaction(async (session) => {
    const allocQuery = Allocation.findById(id);
    if (session) allocQuery.session(session);
    const allocation = await allocQuery;

    if (!allocation) throw new ApiError(404, 'Allocation not found');
    if (allocation.status !== 'PROPOSED') {
      throw new ApiError(400, `Cannot approve allocation in status ${allocation.status}`);
    }

    // Move reserved -> allocated without double subtracting from verified stock
    const updatedResource = await Resource.findOneAndUpdate(
      {
        _id: allocation.resourceId,
        reservedQuantity: { $gte: allocation.allocatedQuantity },
      },
      {
        $inc: {
          reservedQuantity: -allocation.allocatedQuantity,
          allocatedQuantity: allocation.allocatedQuantity,
        },
        $push: {
          stockMovements: {
            type: 'APPROVE_ALLOCATION',
            quantity: allocation.allocatedQuantity,
            referenceId: allocation._id,
            notes: `Allocation ${allocation.allocationCode} approved`,
            actorId: adminId,
          },
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedResource) {
      throw new ApiError(409, 'Reserved stock state conflict while approving allocation');
    }

    updatedResource.availabilityStatus = computeAvailabilityStatus(updatedResource);
    await updatedResource.save(session ? { session } : undefined);

    const before = { status: allocation.status };
    allocation.status = 'APPROVED';
    allocation.approvedBy = adminId;
    allocation.approvedAt = new Date();
    await allocation.save(session ? { session } : undefined);

    await auditService.recordAudit(
      {
        actorId: adminId,
        actorType: 'ADMIN',
        action: 'ALLOCATION_APPROVED',
        entityType: 'Allocation',
        entityId: allocation._id,
        before,
        after: { status: 'APPROVED', allocatedQuantity: allocation.allocatedQuantity },
        ipAddress,
        requestId,
      },
      session
    );

    return { allocation, resource: updatedResource };
  });

  await notificationService.sendNotification({
    recipient: result.resource.providerContact,
    channel: result.resource.providerContact.includes('@') ? 'EMAIL' : 'SMS',
    title: `Resource Allocated (${result.allocation.allocationCode})`,
    message: `${result.allocation.allocatedQuantity} ${result.resource.unit} of ${result.resource.itemName} has been approved for allocation to ${result.allocation.destination || 'relief destination'}.`,
    referenceId: result.allocation._id,
    referenceCode: result.allocation.allocationCode,
  });

  return result.allocation;
}

async function cancelAllocation(id, reason, adminId, ipAddress = '', requestId = '') {
  return runInTransaction(async (session) => {
    const allocQuery = Allocation.findById(id);
    if (session) allocQuery.session(session);
    const allocation = await allocQuery;

    if (!allocation) throw new ApiError(404, 'Allocation not found');
    if (!['PROPOSED', 'APPROVED'].includes(allocation.status)) {
      throw new ApiError(
        400,
        `Cannot cancel allocation once in status ${allocation.status}`
      );
    }

    const wasProposed = allocation.status === 'PROPOSED';
    const incFields = wasProposed
      ? { reservedQuantity: -allocation.allocatedQuantity }
      : { allocatedQuantity: -allocation.allocatedQuantity };

    const updatedResource = await Resource.findOneAndUpdate(
      { _id: allocation.resourceId },
      {
        $inc: incFields,
        $push: {
          stockMovements: {
            type: wasProposed ? 'RELEASE_RESERVATION' : 'CANCEL_ALLOCATION',
            quantity: allocation.allocatedQuantity,
            referenceId: allocation._id,
            notes: `Cancelled allocation ${allocation.allocationCode}: ${reason}`,
            actorId: adminId,
          },
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (updatedResource) {
      updatedResource.availabilityStatus = computeAvailabilityStatus(updatedResource);
      await updatedResource.save(session ? { session } : undefined);
    }

    await Need.updateOne(
      { _id: allocation.needId },
      { $inc: { allocatedQuantity: -allocation.allocatedQuantity } },
      session ? { session } : undefined
    );

    const before = { status: allocation.status };
    allocation.status = 'CANCELLED';
    allocation.notes = `${allocation.notes ? `${allocation.notes} | ` : ''}Cancelled: ${reason}`;
    await allocation.save(session ? { session } : undefined);

    await auditService.recordAudit(
      {
        actorId: adminId,
        actorType: 'ADMIN',
        action: 'ALLOCATION_CANCELLED',
        entityType: 'Allocation',
        entityId: allocation._id,
        before,
        after: { status: 'CANCELLED' },
        reason,
        ipAddress,
        requestId,
      },
      session
    );

    return allocation;
  });
}

async function listAllocations(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.incidentId) filter.incidentId = query.incidentId;
  if (query.status) filter.status = String(query.status).toUpperCase();
  if (query.search) {
    filter.allocationCode = new RegExp(String(query.search), 'i');
  }

  const [items, total] = await Promise.all([
    Allocation.find(filter)
      .populate('incidentId', 'title incidentCode')
      .populate('needId', 'itemName category requiredQuantity allocatedQuantity receivedQuantity unit urgency')
      .populate('resourceId', 'itemName category providerName organization unit')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Allocation.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getAllocationById(id) {
  const allocation = await Allocation.findById(id)
    .populate('incidentId', 'title incidentCode')
    .populate('needId')
    .populate('resourceId')
    .populate('approvedBy', 'name email')
    .lean();
  if (!allocation) throw new ApiError(404, 'Allocation not found');
  return allocation;
}

module.exports = {
  createAllocation,
  approveAllocation,
  cancelAllocation,
  listAllocations,
  getAllocationById,
};
