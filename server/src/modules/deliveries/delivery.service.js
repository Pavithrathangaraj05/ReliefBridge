const Delivery = require('./delivery.model');
const Allocation = require('../allocations/allocation.model');
const Need = require('../needs/need.model');
const Resource = require('../resources/resource.model');
const auditService = require('../audit/audit.service');
const notificationService = require('../notifications/notification.service');
const generateReference = require('../../utils/generateReference');
const { parsePagination } = require('../../utils/pagination');
const { saveEvidenceFile } = require('../../config/storage');
const { runInTransaction } = require('../../config/db');
const ApiError = require('../../utils/ApiError');

async function createDelivery({ allocationId, volunteerId, remarks }, adminId, ipAddress = '', requestId = '') {
  const allocation = await Allocation.findById(allocationId);
  if (!allocation) throw new ApiError(404, 'Allocation not found');
  if (allocation.status !== 'APPROVED') {
    throw new ApiError(400, 'Delivery can only be scheduled for an APPROVED allocation');
  }

  const existing = await Delivery.findOne({
    allocationId,
    status: { $in: ['PENDING', 'IN_TRANSIT'] },
  });
  if (existing) {
    throw new ApiError(409, `Active delivery ${existing.deliveryCode} already exists for this allocation`);
  }

  const deliveryCode = generateReference('DLV');
  const delivery = await Delivery.create({
    deliveryCode,
    allocationId,
    volunteerId: volunteerId || null,
    status: 'PENDING',
    remarks: remarks || '',
  });

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'DELIVERY_CREATED',
    entityType: 'Delivery',
    entityId: delivery._id,
    after: { deliveryCode, allocationId },
    ipAddress,
    requestId,
  });

  return delivery;
}

async function dispatchDelivery(
  id,
  { dispatchedQuantity, dispatchEvidence = [], remarks = '' },
  files = [],
  adminId,
  ipAddress = '',
  requestId = ''
) {
  const uploadedUrls = [];
  for (const file of files || []) {
    const saved = await saveEvidenceFile(file);
    uploadedUrls.push(saved.url);
  }

  const result = await runInTransaction(async (session) => {
    const delQuery = Delivery.findById(id);
    if (session) delQuery.session(session);
    const delivery = await delQuery;
    if (!delivery) throw new ApiError(404, 'Delivery not found');
    if (delivery.status !== 'PENDING') {
      throw new ApiError(400, `Cannot dispatch delivery from status ${delivery.status}`);
    }

    const allocQuery = Allocation.findById(delivery.allocationId);
    if (session) allocQuery.session(session);
    const allocation = await allocQuery;
    if (!allocation || allocation.status !== 'APPROVED') {
      throw new ApiError(400, 'Allocation must be APPROVED before dispatch');
    }

    if (dispatchedQuantity > allocation.allocatedQuantity) {
      throw new ApiError(
        400,
        `Dispatched quantity (${dispatchedQuantity}) cannot exceed allocated quantity (${allocation.allocatedQuantity})`
      );
    }

    const before = delivery.toObject();
    delivery.dispatchedQuantity = dispatchedQuantity;
    delivery.dispatchDate = new Date();
    delivery.status = 'IN_TRANSIT';
    delivery.dispatchEvidence = [...(dispatchEvidence || []), ...uploadedUrls];
    if (remarks) delivery.remarks = remarks;
    await delivery.save(session ? { session } : undefined);

    allocation.status = 'DISPATCHED';
    await allocation.save(session ? { session } : undefined);

    await Resource.updateOne(
      { _id: allocation.resourceId },
      {
        $inc: { dispatchedQuantity },
        $push: {
          stockMovements: {
            type: 'DISPATCH',
            quantity: dispatchedQuantity,
            referenceId: delivery._id,
            notes: `Dispatched via ${delivery.deliveryCode}`,
            actorId: adminId,
          },
        },
      },
      session ? { session } : undefined
    );

    await auditService.recordAudit(
      {
        actorId: adminId,
        actorType: 'ADMIN',
        action: 'DELIVERY_DISPATCHED',
        entityType: 'Delivery',
        entityId: delivery._id,
        before,
        after: delivery.toObject(),
        ipAddress,
        requestId,
      },
      session
    );

    return { delivery, allocation };
  });

  return result.delivery;
}

async function receiveDelivery(
  id,
  { receivedQuantity, confirmedBy, confirmationMethod, receiptEvidence = [], remarks = '' },
  files = [],
  adminId,
  ipAddress = '',
  requestId = ''
) {
  const uploadedUrls = [];
  for (const file of files || []) {
    const saved = await saveEvidenceFile(file);
    uploadedUrls.push(saved.url);
  }

  const result = await runInTransaction(async (session) => {
    const delQuery = Delivery.findById(id);
    if (session) delQuery.session(session);
    const delivery = await delQuery;
    if (!delivery) throw new ApiError(404, 'Delivery not found');
    if (delivery.status !== 'IN_TRANSIT') {
      throw new ApiError(400, 'Only IN_TRANSIT deliveries can be marked as received');
    }

    if (receivedQuantity > delivery.dispatchedQuantity) {
      throw new ApiError(
        400,
        `Received quantity (${receivedQuantity}) cannot exceed dispatched quantity (${delivery.dispatchedQuantity})`
      );
    }

    const allocQuery = Allocation.findById(delivery.allocationId);
    if (session) allocQuery.session(session);
    const allocation = await allocQuery;
    if (!allocation) throw new ApiError(404, 'Linked allocation not found');

    const isPartial = receivedQuantity < delivery.dispatchedQuantity;
    const before = delivery.toObject();

    delivery.receivedQuantity = receivedQuantity;
    delivery.deliveryDate = new Date();
    delivery.status = isPartial ? 'PARTIAL' : 'RECEIVED';
    delivery.confirmedBy = confirmedBy;
    delivery.confirmationMethod = confirmationMethod || 'RECEIPT_SIGN_OFF';
    delivery.receiptEvidence = [...(receiptEvidence || []), ...uploadedUrls];
    if (remarks) delivery.remarks = remarks;
    await delivery.save(session ? { session } : undefined);

    allocation.status = isPartial ? 'PARTIAL_DELIVERY' : 'DELIVERED';
    await allocation.save(session ? { session } : undefined);

    const resQuery = Resource.findByIdAndUpdate(
      allocation.resourceId,
      {
        $inc: { receivedQuantity },
        $push: {
          stockMovements: {
            type: 'RECEIPT',
            quantity: receivedQuantity,
            referenceId: delivery._id,
            notes: `Confirmed receipt (${delivery.status}) for ${delivery.deliveryCode}`,
            actorId: adminId,
          },
        },
      },
      { new: true, ...(session ? { session } : {}) }
    );
    const updatedResource = await resQuery;

    const needQuery = Need.findById(allocation.needId);
    if (session) needQuery.session(session);
    const need = await needQuery;
    if (need) {
      need.receivedQuantity = (need.receivedQuantity || 0) + receivedQuantity;
      if (need.receivedQuantity >= need.requiredQuantity) {
        need.status = 'FULFILLED';
      } else if (need.receivedQuantity > 0) {
        need.status = 'PARTIAL';
      }
      await need.save(session ? { session } : undefined);
    }

    await auditService.recordAudit(
      {
        actorId: adminId,
        actorType: 'ADMIN',
        action: isPartial ? 'DELIVERY_PARTIAL_RECEIVED' : 'DELIVERY_RECEIVED',
        entityType: 'Delivery',
        entityId: delivery._id,
        before,
        after: {
          status: delivery.status,
          receivedQuantity,
          dispatchedQuantity: delivery.dispatchedQuantity,
          confirmedBy,
          needOutstandingQuantity: need
            ? Math.max(0, need.requiredQuantity - need.receivedQuantity)
            : null,
        },
        ipAddress,
        requestId,
      },
      session
    );

    return { delivery, allocation, resource: updatedResource, need };
  });

  if (result.resource?.providerContact) {
    await notificationService.sendNotification({
      recipient: result.resource.providerContact,
      channel: result.resource.providerContact.includes('@') ? 'EMAIL' : 'SMS',
      title: `Delivery Confirmation (${result.delivery.deliveryCode})`,
      message: `${result.delivery.receivedQuantity} ${result.resource.unit} of ${result.resource.itemName} was confirmed received by ${confirmedBy}.`,
      referenceId: result.delivery._id,
      referenceCode: result.delivery.deliveryCode,
    });
  }

  return result;
}

async function failDelivery(id, { remarks }, adminId, ipAddress = '', requestId = '') {
  const delivery = await Delivery.findById(id);
  if (!delivery) throw new ApiError(404, 'Delivery not found');
  if (!['PENDING', 'IN_TRANSIT'].includes(delivery.status)) {
    throw new ApiError(400, `Cannot mark delivery failed from status ${delivery.status}`);
  }

  const before = delivery.toObject();
  delivery.status = 'FAILED';
  delivery.remarks = remarks;
  await delivery.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'DELIVERY_FAILED',
    entityType: 'Delivery',
    entityId: delivery._id,
    before,
    after: delivery.toObject(),
    reason: remarks,
    ipAddress,
    requestId,
  });

  return delivery;
}

async function listDeliveries(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = String(query.status).toUpperCase();
  if (query.search) filter.deliveryCode = new RegExp(String(query.search), 'i');

  const [items, total] = await Promise.all([
    Delivery.find(filter)
      .populate({
        path: 'allocationId',
        populate: [
          { path: 'incidentId', select: 'title incidentCode' },
          { path: 'needId', select: 'itemName category unit requiredQuantity receivedQuantity' },
          { path: 'resourceId', select: 'itemName providerName organization unit' },
        ],
      })
      .populate('volunteerId', 'name contact')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Delivery.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getDeliveryById(id) {
  const delivery = await Delivery.findById(id)
    .populate({
      path: 'allocationId',
      populate: [
        { path: 'incidentId', select: 'title incidentCode' },
        { path: 'needId' },
        { path: 'resourceId' },
      ],
    })
    .populate('volunteerId', 'name contact skills')
    .lean();
  if (!delivery) throw new ApiError(404, 'Delivery not found');
  return delivery;
}

module.exports = {
  createDelivery,
  dispatchDelivery,
  receiveDelivery,
  failDelivery,
  listDeliveries,
  getDeliveryById,
};
