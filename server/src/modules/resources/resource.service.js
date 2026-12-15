const Resource = require('./resource.model');
const Need = require('../needs/need.model');
const auditService = require('../audit/audit.service');
const { parsePagination } = require('../../utils/pagination');
const { calculateNeedMetrics, calculateResourceAvailable } = require('../../utils/calculateShortage');
const ApiError = require('../../utils/ApiError');

function computeAvailabilityStatus(resource) {
  if (resource.expiryDate && new Date(resource.expiryDate).getTime() <= Date.now()) {
    return 'EXPIRED';
  }
  const available = calculateResourceAvailable(resource);
  const committed = (resource.reservedQuantity || 0) + (resource.allocatedQuantity || 0);
  if (available <= 0) {
    return (resource.reservedQuantity || 0) > 0 && (resource.allocatedQuantity || 0) === 0
      ? 'RESERVED'
      : 'EXHAUSTED';
  }
  if (committed > 0) {
    return 'PARTIAL';
  }
  return 'AVAILABLE';
}

async function listResources(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.incidentId) filter.incidentId = query.incidentId;
  if (query.category) filter.category = String(query.category).toUpperCase();
  if (query.availabilityStatus) filter.availabilityStatus = String(query.availabilityStatus).toUpperCase();
  if (query.search) {
    const rx = new RegExp(String(query.search), 'i');
    filter.$or = [{ itemName: rx }, { providerName: rx }, { organization: rx }, { category: rx }];
  }

  const [items, total] = await Promise.all([
    Resource.find(filter).populate('incidentId', 'title incidentCode').sort(sort).skip(skip).limit(limit).lean(),
    Resource.countDocuments(filter),
  ]);

  const enriched = items.map((r) => ({
    ...r,
    availableQuantity: calculateResourceAvailable(r),
  }));

  return {
    items: enriched,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getResourceById(id) {
  const resource = await Resource.findById(id).populate('incidentId', 'title incidentCode').lean();
  if (!resource) throw new ApiError(404, 'Resource not found');
  return {
    ...resource,
    availableQuantity: calculateResourceAvailable(resource),
  };
}

async function createResource(payload, adminId, ipAddress = '', requestId = '') {
  const resource = await Resource.create({
    ...payload,
    category: payload.category.toUpperCase(),
    offeredQuantity: payload.verifiedQuantity,
    verifiedQuantity: payload.verifiedQuantity,
    availabilityStatus: 'AVAILABLE',
    verifiedAt: new Date(),
    stockMovements: [
      {
        type: 'INITIAL_VERIFICATION',
        quantity: payload.verifiedQuantity,
        notes: 'Created directly by institutional administrator',
        actorId: adminId,
      },
    ],
  });

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'RESOURCE_CREATED',
    entityType: 'Resource',
    entityId: resource._id,
    after: {
      itemName: resource.itemName,
      verifiedQuantity: resource.verifiedQuantity,
      category: resource.category,
    },
    ipAddress,
    requestId,
  });

  return resource;
}

async function updateResource(id, payload, adminId, ipAddress = '', requestId = '') {
  const resource = await Resource.findById(id);
  if (!resource) throw new ApiError(404, 'Resource not found');

  const before = resource.toObject();
  const forbiddenDirectFields = [
    'verifiedQuantity',
    'reservedQuantity',
    'allocatedQuantity',
    'dispatchedQuantity',
    'receivedQuantity',
  ];
  for (const field of forbiddenDirectFields) {
    delete payload[field];
  }

  if (payload.category) payload.category = payload.category.toUpperCase();
  Object.assign(resource, payload);
  resource.availabilityStatus = computeAvailabilityStatus(resource);
  await resource.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'RESOURCE_UPDATED',
    entityType: 'Resource',
    entityId: resource._id,
    before,
    after: resource.toObject(),
    ipAddress,
    requestId,
  });

  return resource;
}

async function adjustStock(id, { delta, reason }, adminId, ipAddress = '', requestId = '') {
  const resource = await Resource.findById(id);
  if (!resource) throw new ApiError(404, 'Resource not found');

  const committed = (resource.reservedQuantity || 0) + (resource.allocatedQuantity || 0);
  const newVerified = (resource.verifiedQuantity || 0) + delta;

  if (newVerified < 0 || newVerified < committed) {
    throw new ApiError(
      400,
      `Cannot reduce verified stock below committed quantity (${committed})`
    );
  }

  const before = {
    verifiedQuantity: resource.verifiedQuantity,
    availabilityStatus: resource.availabilityStatus,
  };

  resource.verifiedQuantity = newVerified;
  resource.availabilityStatus = computeAvailabilityStatus(resource);
  resource.stockMovements.push({
    type: 'MANUAL_ADJUSTMENT',
    quantity: delta,
    notes: reason,
    actorId: adminId,
  });

  await resource.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'RESOURCE_STOCK_ADJUSTED',
    entityType: 'Resource',
    entityId: resource._id,
    before,
    after: {
      verifiedQuantity: resource.verifiedQuantity,
      availabilityStatus: resource.availabilityStatus,
    },
    reason,
    ipAddress,
    requestId,
  });

  return {
    ...resource.toObject(),
    availableQuantity: calculateResourceAvailable(resource),
  };
}

async function getShortages(query = {}) {
  const filter = { status: { $in: ['OPEN', 'PARTIAL'] } };
  if (query.incidentId) filter.incidentId = query.incidentId;
  if (query.category) filter.category = String(query.category).toUpperCase();
  if (query.urgency) filter.urgency = String(query.urgency).toUpperCase();

  const needs = await Need.find(filter)
    .populate('incidentId', 'title incidentCode severity')
    .sort({ createdAt: -1 })
    .lean();

  const resources = await Resource.find({
    availabilityStatus: { $in: ['AVAILABLE', 'PARTIAL'] },
    $or: [{ expiryDate: null }, { expiryDate: { $gt: new Date() } }],
  }).lean();

  const stockByCategory = resources.reduce((acc, r) => {
    const avail = calculateResourceAvailable(r);
    acc[r.category] = (acc[r.category] || 0) + avail;
    return acc;
  }, {});

  const shortages = needs
    .map((need) => {
      const metrics = calculateNeedMetrics(need);
      const categoryAvailable = stockByCategory[need.category] || 0;
      return {
        ...need,
        ...metrics,
        categoryAvailableStock: categoryAvailable,
        netGapAfterAvailableStock: Math.max(0, metrics.unallocatedQuantity - categoryAvailable),
      };
    })
    .filter((n) => n.outstandingQuantity > 0);

  return shortages;
}

async function getExpiringResources(days = 14) {
  const threshold = new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000);
  const items = await Resource.find({
    expiryDate: { $ne: null, $lte: threshold },
    availabilityStatus: { $ne: 'EXHAUSTED' },
  })
    .populate('incidentId', 'title incidentCode')
    .sort({ expiryDate: 1 })
    .lean();

  return items.map((r) => ({
    ...r,
    availableQuantity: calculateResourceAvailable(r),
    isExpired: new Date(r.expiryDate).getTime() <= Date.now(),
  }));
}

module.exports = {
  computeAvailabilityStatus,
  listResources,
  getResourceById,
  createResource,
  updateResource,
  adjustStock,
  getShortages,
  getExpiringResources,
};
