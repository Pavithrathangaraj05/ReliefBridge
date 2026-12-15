const Incident = require('./incident.model');
const Need = require('../needs/need.model');
const Resource = require('../resources/resource.model');
const Allocation = require('../allocations/allocation.model');
const Campaign = require('../campaigns/campaign.model');
const Donation = require('../donations/donation.model');
const FundUsage = require('../donations/fundUsage.model');
const Volunteer = require('../submissions/volunteer.model');
const auditService = require('../audit/audit.service');
const generateReference = require('../../utils/generateReference');
const { parsePagination } = require('../../utils/pagination');
const { calculateNeedMetrics, calculateResourceAvailable } = require('../../utils/calculateShortage');
const ApiError = require('../../utils/ApiError');

const PUBLIC_INCIDENT_STATUSES = ['ACTIVE', 'MONITORING', 'RESOLVED', 'CLOSED'];

async function listPublicIncidents(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {
    status: { $in: PUBLIC_INCIDENT_STATUSES },
  };
  if (query.status && PUBLIC_INCIDENT_STATUSES.includes(String(query.status))) {
    filter.status = String(query.status);
  }
  if (query.category) filter.category = String(query.category).toUpperCase();
  if (query.severity) filter.severity = String(query.severity).toUpperCase();
  if (query.district) filter['location.district'] = new RegExp(String(query.district), 'i');
  if (query.search) {
    const rx = new RegExp(String(query.search), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { incidentCode: rx }, { 'location.district': rx }];
  }

  const [items, total] = await Promise.all([
    Incident.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function listAllIncidentsAdmin(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = String(query.status).toUpperCase();
  if (query.category) filter.category = String(query.category).toUpperCase();
  if (query.severity) filter.severity = String(query.severity).toUpperCase();
  if (query.search) {
    const rx = new RegExp(String(query.search), 'i');
    filter.$or = [{ title: rx }, { incidentCode: rx }, { 'location.district': rx }];
  }

  const [items, total] = await Promise.all([
    Incident.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getIncidentById(id, { includeDrafts = false } = {}) {
  const incident = await Incident.findById(id).lean();
  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }
  if (!includeDrafts && !PUBLIC_INCIDENT_STATUSES.includes(incident.status)) {
    throw new ApiError(404, 'Incident not found');
  }
  return incident;
}

async function getIncidentNeeds(incidentId, query = {}) {
  await getIncidentById(incidentId, { includeDrafts: false });
  const { page, limit, skip } = parsePagination(query);
  const filter = { incidentId, status: { $ne: 'CANCELLED' } };
  if (query.category) filter.category = String(query.category).toUpperCase();
  if (query.urgency) filter.urgency = String(query.urgency).toUpperCase();

  const [needs, total] = await Promise.all([
    Need.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Need.countDocuments(filter),
  ]);

  const enriched = needs.map((n) => ({
    ...n,
    ...calculateNeedMetrics(n),
  }));

  return {
    items: enriched,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getIncidentPublicResources(incidentId, query = {}) {
  await getIncidentById(incidentId, { includeDrafts: false });
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    $or: [{ incidentId }, { incidentId: null }],
    availabilityStatus: { $in: ['AVAILABLE', 'PARTIAL', 'RESERVED'] },
  };
  if (query.category) filter.category = String(query.category).toUpperCase();

  const [resources, total] = await Promise.all([
    Resource.find(filter)
      .select('incidentId category itemName verifiedQuantity reservedQuantity allocatedQuantity receivedQuantity unit condition availabilityStatus location.address organization transportAvailable expiryDate verifiedAt')
      .sort({ verifiedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Resource.countDocuments(filter),
  ]);

  const sanitized = resources.map((r) => ({
    _id: r._id,
    incidentId: r.incidentId,
    category: r.category,
    itemName: r.itemName,
    verifiedQuantity: r.verifiedQuantity,
    availableQuantity: calculateResourceAvailable(r),
    unit: r.unit,
    condition: r.condition,
    availabilityStatus: r.availabilityStatus,
    organization: r.organization || 'Verified Community Contributor',
    locationSummary: r.location?.address || '',
    transportAvailable: r.transportAvailable,
    expiryDate: r.expiryDate,
    verifiedAt: r.verifiedAt,
  }));

  return {
    items: sanitized,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getIncidentSummary(incidentId) {
  const incident = await getIncidentById(incidentId, { includeDrafts: false });
  const [needs, resources, allocations, campaigns, donations, fundUsages, volunteersCount] =
    await Promise.all([
      Need.find({ incidentId, status: { $ne: 'CANCELLED' } }).lean(),
      Resource.find({ incidentId }).lean(),
      Allocation.find({ incidentId, status: { $ne: 'CANCELLED' } }).lean(),
      Campaign.find({ incidentId, status: { $ne: 'DRAFT' } }).lean(),
      Donation.find({
        incidentId,
        paymentStatus: { $in: ['CAPTURED', 'PARTIALLY_REFUNDED'] },
      }).lean(),
      FundUsage.find({ incidentId }).sort({ disbursedAt: -1 }).lean(),
      Volunteer.countDocuments({
        $or: [{ incidentId }, { assignedIncidentId: incidentId }],
      }),
    ]);

  const totals = needs.reduce(
    (acc, need) => {
      const m = calculateNeedMetrics(need);
      acc.totalRequired += m.requiredQuantity;
      acc.totalAllocated += m.allocatedQuantity;
      acc.totalReceived += m.receivedQuantity;
      acc.totalOutstanding += m.outstandingQuantity;
      return acc;
    },
    { totalRequired: 0, totalAllocated: 0, totalReceived: 0, totalOutstanding: 0 }
  );

  const availableStock = resources.reduce(
    (sum, r) => sum + calculateResourceAvailable(r),
    0
  );

  const raisedByCampaign = donations.reduce((acc, d) => {
    const key = String(d.campaignId);
    acc[key] = (acc[key] || 0) + Math.max(0, (d.amount || 0) - (d.refundedAmount || 0));
    return acc;
  }, {});

  const spentByCampaign = fundUsages.reduce((acc, u) => {
    const key = String(u.campaignId);
    acc[key] = (acc[key] || 0) + (u.amount || 0);
    return acc;
  }, {});

  const enrichedCampaigns = campaigns.map((c) => ({
    ...c,
    raisedAmount: raisedByCampaign[String(c._id)] || 0,
    disbursedAmount: spentByCampaign[String(c._id)] || 0,
  }));

  const totalDonationsCaptured = donations.reduce(
    (sum, d) => sum + Math.max(0, (d.amount || 0) - (d.refundedAmount || 0)),
    0
  );
  const totalDisbursed = fundUsages.reduce((sum, u) => sum + (u.amount || 0), 0);

  return {
    incident,
    needCount: needs.length,
    resourceOfferCount: resources.length,
    allocationCount: allocations.length,
    volunteersCount,
    availableStock,
    campaigns: enrichedCampaigns,
    fundUsages,
    totalDonationsCaptured,
    totalDisbursed,
    remainingFunds: Math.max(0, totalDonationsCaptured - totalDisbursed),
    ...totals,
  };
}

async function createIncident(payload, adminId, ipAddress = '', requestId = '') {
  const incidentCode = generateReference('INC');
  const incident = await Incident.create({
    ...payload,
    incidentCode,
    status: payload.status || 'DRAFT',
    publishedAt: payload.status === 'ACTIVE' ? new Date() : null,
    createdBy: adminId,
  });

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'INCIDENT_CREATED',
    entityType: 'Incident',
    entityId: incident._id,
    after: incident.toObject(),
    ipAddress,
    requestId,
  });

  return incident;
}

async function updateIncident(id, payload, adminId, ipAddress = '', requestId = '') {
  const incident = await Incident.findById(id);
  if (!incident) throw new ApiError(404, 'Incident not found');
  if (incident.status === 'ARCHIVED') {
    throw new ApiError(400, 'Archived incidents cannot be modified');
  }

  const before = incident.toObject();
  Object.assign(incident, payload);
  await incident.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'INCIDENT_UPDATED',
    entityType: 'Incident',
    entityId: incident._id,
    before,
    after: incident.toObject(),
    ipAddress,
    requestId,
  });

  return incident;
}

async function changeIncidentStatus(id, { status, reason }, adminId, ipAddress = '', requestId = '') {
  const incident = await Incident.findById(id);
  if (!incident) throw new ApiError(404, 'Incident not found');

  const before = { status: incident.status, publishedAt: incident.publishedAt };
  incident.status = status;
  if (status === 'ACTIVE' && !incident.publishedAt) {
    incident.publishedAt = new Date();
  }
  await incident.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'INCIDENT_STATUS_CHANGED',
    entityType: 'Incident',
    entityId: incident._id,
    before,
    after: { status: incident.status, publishedAt: incident.publishedAt },
    reason,
    ipAddress,
    requestId,
  });

  return incident;
}

async function publishIncident(id, adminId, ipAddress = '', requestId = '') {
  return changeIncidentStatus(
    id,
    { status: 'ACTIVE', reason: 'Published to public portal' },
    adminId,
    ipAddress,
    requestId
  );
}

async function deleteOrArchiveIncident(id, adminId, ipAddress = '', requestId = '') {
  const incident = await Incident.findById(id);
  if (!incident) throw new ApiError(404, 'Incident not found');

  if (incident.status === 'DRAFT' && !incident.publishedAt) {
    const before = incident.toObject();
    await Incident.deleteOne({ _id: id });
    await auditService.recordAudit({
      actorId: adminId,
      actorType: 'ADMIN',
      action: 'INCIDENT_DRAFT_DELETED',
      entityType: 'Incident',
      entityId: incident._id,
      before,
      ipAddress,
      requestId,
    });
    return { deleted: true, archived: false };
  }

  await changeIncidentStatus(
    id,
    { status: 'ARCHIVED', reason: 'Published incident archived for audit retention' },
    adminId,
    ipAddress,
    requestId
  );
  return { deleted: false, archived: true };
}

module.exports = {
  listPublicIncidents,
  listAllIncidentsAdmin,
  getIncidentById,
  getIncidentNeeds,
  getIncidentPublicResources,
  getIncidentSummary,
  createIncident,
  updateIncident,
  changeIncidentStatus,
  publishIncident,
  deleteOrArchiveIncident,
};
