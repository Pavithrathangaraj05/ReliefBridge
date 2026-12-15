const Campaign = require('./campaign.model');
const Donation = require('../donations/donation.model');
const FundUsage = require('../donations/fundUsage.model');
const auditService = require('../audit/audit.service');
const { parsePagination } = require('../../utils/pagination');
const ApiError = require('../../utils/ApiError');

async function getCapturedTotalsByCampaignIds(campaignIds) {
  if (!campaignIds.length) return {};
  const [rows, usageRows] = await Promise.all([
    Donation.aggregate([
      {
        $match: {
          campaignId: { $in: campaignIds },
          paymentStatus: { $in: ['CAPTURED', 'PARTIALLY_REFUNDED'] },
        },
      },
      {
        $group: {
          _id: '$campaignId',
          capturedAmount: {
            $sum: {
              $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }],
            },
          },
          donationCount: { $sum: 1 },
        },
      },
    ]),
    FundUsage.aggregate([
      { $match: { campaignId: { $in: campaignIds } } },
      { $group: { _id: '$campaignId', disbursedAmount: { $sum: '$amount' } } },
    ]),
  ]);

  const usageMap = usageRows.reduce((acc, u) => {
    acc[String(u._id)] = u.disbursedAmount || 0;
    return acc;
  }, {});

  return rows.reduce((acc, row) => {
    const raised = Math.max(0, row.capturedAmount || 0);
    const disbursed = usageMap[String(row._id)] || 0;
    acc[String(row._id)] = {
      raisedAmount: raised,
      disbursedAmount: disbursed,
      remainingBalance: Math.max(0, raised - disbursed),
      donationCount: row.donationCount || 0,
    };
    return acc;
  }, {});
}

async function listPublicCampaigns(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = { status: 'ACTIVE' };
  if (query.incidentId) filter.incidentId = query.incidentId;

  const [items, total] = await Promise.all([
    Campaign.find(filter)
      .populate('incidentId', 'title incidentCode severity location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Campaign.countDocuments(filter),
  ]);

  const totalsMap = await getCapturedTotalsByCampaignIds(items.map((c) => c._id));
  const enriched = items.map((c) => ({
    ...c,
    raisedAmount: totalsMap[String(c._id)]?.raisedAmount || 0,
    disbursedAmount: totalsMap[String(c._id)]?.disbursedAmount || 0,
    remainingBalance: totalsMap[String(c._id)]?.remainingBalance || 0,
    donationCount: totalsMap[String(c._id)]?.donationCount || 0,
  }));

  return {
    items: enriched,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function listAdminCampaigns(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = String(query.status).toUpperCase();

  const [items, total] = await Promise.all([
    Campaign.find(filter)
      .populate('incidentId', 'title incidentCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Campaign.countDocuments(filter),
  ]);

  const totalsMap = await getCapturedTotalsByCampaignIds(items.map((c) => c._id));
  const enriched = items.map((c) => ({
    ...c,
    raisedAmount: totalsMap[String(c._id)]?.raisedAmount || 0,
    disbursedAmount: totalsMap[String(c._id)]?.disbursedAmount || 0,
    remainingBalance: totalsMap[String(c._id)]?.remainingBalance || 0,
    donationCount: totalsMap[String(c._id)]?.donationCount || 0,
  }));

  return {
    items: enriched,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getCampaignById(id, { includeAllStatuses = false } = {}) {
  const campaign = await Campaign.findById(id)
    .populate('incidentId', 'title incidentCode severity location')
    .lean();
  if (!campaign || (!includeAllStatuses && campaign.status === 'DRAFT')) {
    throw new ApiError(404, 'Campaign not found');
  }
  const totalsMap = await getCapturedTotalsByCampaignIds([campaign._id]);
  return {
    ...campaign,
    raisedAmount: totalsMap[String(campaign._id)]?.raisedAmount || 0,
    donationCount: totalsMap[String(campaign._id)]?.donationCount || 0,
  };
}

async function createCampaign(payload, adminId, ipAddress = '', requestId = '') {
  const campaign = await Campaign.create({
    ...payload,
    startsAt: payload.startsAt ? new Date(payload.startsAt) : new Date(),
    endsAt: payload.endsAt ? new Date(payload.endsAt) : null,
    createdBy: adminId,
  });

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'CAMPAIGN_CREATED',
    entityType: 'Campaign',
    entityId: campaign._id,
    after: { title: campaign.title, targetAmount: campaign.targetAmount, status: campaign.status },
    ipAddress,
    requestId,
  });

  return campaign;
}

async function updateCampaign(id, payload, adminId, ipAddress = '', requestId = '') {
  const campaign = await Campaign.findById(id);
  if (!campaign) throw new ApiError(404, 'Campaign not found');

  const before = campaign.toObject();
  Object.assign(campaign, payload);
  await campaign.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'CAMPAIGN_UPDATED',
    entityType: 'Campaign',
    entityId: campaign._id,
    before,
    after: campaign.toObject(),
    ipAddress,
    requestId,
  });

  return campaign;
}

module.exports = {
  listPublicCampaigns,
  listAdminCampaigns,
  getCampaignById,
  createCampaign,
  updateCampaign,
};
