const Incident = require('../incidents/incident.model');
const Submission = require('../submissions/submission.model');
const Need = require('../needs/need.model');
const Resource = require('../resources/resource.model');
const Allocation = require('../allocations/allocation.model');
const Delivery = require('../deliveries/delivery.model');
const Donation = require('../donations/donation.model');
const FundUsage = require('../donations/fundUsage.model');
const Volunteer = require('../submissions/volunteer.model');
const { calculateNeedMetrics, calculateResourceAvailable } = require('../../utils/calculateShortage');

async function getPublicSummary() {
  const [
    activeIncidents,
    verifiedNeedsCount,
    verifiedResourcesCount,
    activeAllocationsCount,
    deliveredCount,
    volunteersCount,
    donationsSummary,
    fundUsageAgg,
  ] = await Promise.all([
    Incident.countDocuments({ status: { $in: ['ACTIVE', 'MONITORING'] } }),
    Need.countDocuments({ status: { $ne: 'CANCELLED' } }),
    Resource.countDocuments({}),
    Allocation.countDocuments({ status: { $in: ['PROPOSED', 'APPROVED', 'DISPATCHED', 'PARTIAL_DELIVERY'] } }),
    Delivery.countDocuments({ status: { $in: ['PARTIAL', 'RECEIVED'] } }),
    Volunteer.countDocuments({}),
    Donation.aggregate([
      { $match: { paymentStatus: { $in: ['CAPTURED', 'PARTIALLY_REFUNDED'] } } },
      {
        $group: {
          _id: null,
          totalCaptured: {
            $sum: { $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }] },
          },
          count: { $sum: 1 },
        },
      },
    ]),
    FundUsage.aggregate([
      { $group: { _id: null, totalDisbursed: { $sum: '$amount' } } },
    ]),
  ]);

  const needs = await Need.find({ status: { $ne: 'CANCELLED' } }).lean();
  const fulfilment = needs.reduce(
    (acc, n) => {
      acc.required += n.requiredQuantity || 0;
      acc.received += n.receivedQuantity || 0;
      return acc;
    },
    { required: 0, received: 0 }
  );

  const totalDonationsCaptured = donationsSummary[0]?.totalCaptured || 0;
  const totalDisbursedFunds = fundUsageAgg[0]?.totalDisbursed || 0;

  return {
    activeIncidents,
    verifiedNeedsCount,
    verifiedResourcesCount,
    activeAllocationsCount,
    deliveredCount,
    volunteersCount,
    totalDonationsCaptured,
    totalDisbursedFunds,
    remainingFundsBalance: Math.max(0, totalDonationsCaptured - totalDisbursedFunds),
    capturedDonationCount: donationsSummary[0]?.count || 0,
    overallFulfilmentPercentage:
      fulfilment.required > 0
        ? Math.min(100, Math.round((fulfilment.received / fulfilment.required) * 100))
        : 0,
  };
}

async function getPublicShortages() {
  const needs = await Need.find({ status: { $in: ['OPEN', 'PARTIAL'] } })
    .populate('incidentId', 'title incidentCode severity')
    .sort({ createdAt: -1 })
    .lean();

  return needs
    .map((n) => ({
      _id: n._id,
      incident: n.incidentId,
      category: n.category,
      itemName: n.itemName,
      unit: n.unit,
      urgency: n.urgency,
      locationAddress: n.location?.address || '',
      ...calculateNeedMetrics(n),
    }))
    .filter((n) => n.outstandingQuantity > 0);
}

async function getPublicContributions() {
  const [byType, resourcesByCategory] = await Promise.all([
    Submission.aggregate([
      { $match: { verificationStatus: 'VERIFIED' } },
      { $group: { _id: '$submissionType', count: { $sum: 1 } } },
    ]),
    Resource.aggregate([
      {
        $group: {
          _id: '$category',
          verifiedQuantity: { $sum: '$verifiedQuantity' },
          allocatedQuantity: { $sum: '$allocatedQuantity' },
          receivedQuantity: { $sum: '$receivedQuantity' },
          offerCount: { $sum: 1 },
        },
      },
      { $sort: { verifiedQuantity: -1 } },
    ]),
  ]);

  return {
    verifiedSubmissionsByType: byType.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {}),
    resourcesByCategory,
  };
}

async function getPublicAllocationsProgress() {
  const allocations = await Allocation.find({ status: { $ne: 'CANCELLED' } })
    .populate('incidentId', 'title incidentCode')
    .populate('needId', 'itemName category unit requiredQuantity receivedQuantity')
    .populate('resourceId', 'itemName organization unit')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const allocIds = allocations.map((a) => a._id);
  const deliveries = await Delivery.find({ allocationId: { $in: allocIds } })
    .select('allocationId deliveryCode status dispatchedQuantity receivedQuantity dispatchDate deliveryDate')
    .lean();
  const deliveryMap = deliveries.reduce((acc, d) => {
    acc[String(d.allocationId)] = d;
    return acc;
  }, {});

  return allocations.map((a) => ({
    _id: a._id,
    allocationCode: a.allocationCode,
    incident: a.incidentId,
    needItem: a.needId?.itemName,
    category: a.needId?.category,
    providerOrganization: a.resourceId?.organization || 'Verified Community Contributor',
    allocatedQuantity: a.allocatedQuantity,
    unit: a.needId?.unit || a.resourceId?.unit || 'units',
    status: a.status,
    destination: a.destination,
    delivery: deliveryMap[String(a._id)] || null,
    updatedAt: a.updatedAt,
  }));
}

async function getPublicTimeline() {
  const [recentIncidents, recentDeliveries] = await Promise.all([
    Incident.find({ status: { $in: ['ACTIVE', 'MONITORING', 'RESOLVED'] } })
      .select('incidentCode title category severity status location.district location.state publishedAt updatedAt')
      .sort({ updatedAt: -1 })
      .limit(15)
      .lean(),
    Delivery.find({ status: { $in: ['IN_TRANSIT', 'PARTIAL', 'RECEIVED'] } })
      .populate({
        path: 'allocationId',
        select: 'allocationCode destination incidentId needId',
        populate: [
          { path: 'incidentId', select: 'title incidentCode' },
          { path: 'needId', select: 'itemName unit' },
        ],
      })
      .select('deliveryCode status dispatchedQuantity receivedQuantity dispatchDate deliveryDate updatedAt')
      .sort({ updatedAt: -1 })
      .limit(15)
      .lean(),
  ]);

  const events = [
    ...recentIncidents.map((inc) => ({
      type: 'INCIDENT',
      code: inc.incidentCode,
      title: `${inc.title} (${inc.status})`,
      subtitle: `${inc.location?.district}, ${inc.location?.state} · Severity: ${inc.severity}`,
      at: inc.publishedAt || inc.updatedAt,
    })),
    ...recentDeliveries.map((del) => ({
      type: 'DELIVERY',
      code: del.deliveryCode,
      title: `${del.allocationId?.needId?.itemName || 'Relief Stock'} — ${del.status}`,
      subtitle: `${del.receivedQuantity || del.dispatchedQuantity} ${del.allocationId?.needId?.unit || 'units'} for ${del.allocationId?.incidentId?.title || 'Incident'}`,
      at: del.deliveryDate || del.dispatchDate || del.updatedAt,
    })),
  ];

  events.sort((a, b) => new Date(b.at) - new Date(a.at));
  return events.slice(0, 20);
}

async function getAdminDashboardSummary() {
  const [
    activeIncidents,
    pendingReviews,
    verifiedContributions,
    activeAllocations,
    pendingDeliveries,
    openCorrectionsCount,
    publicSummary,
    needs,
    resources,
  ] = await Promise.all([
    Incident.countDocuments({ status: { $in: ['ACTIVE', 'MONITORING'] } }),
    Submission.countDocuments({ verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'NEEDS_CLARIFICATION'] } }),
    Submission.countDocuments({ verificationStatus: 'VERIFIED' }),
    Allocation.countDocuments({ status: { $in: ['PROPOSED', 'APPROVED', 'DISPATCHED', 'PARTIAL_DELIVERY'] } }),
    Delivery.countDocuments({ status: { $in: ['PENDING', 'IN_TRANSIT'] } }),
    Submission.countDocuments({ 'corrections.status': 'OPEN' }),
    getPublicSummary(),
    Need.find({ status: { $ne: 'CANCELLED' } }).lean(),
    Resource.find({}).lean(),
  ]);

  const criticalShortages = needs.filter(
    (n) => n.urgency === 'CRITICAL' && n.requiredQuantity - n.receivedQuantity > 0
  ).length;

  const totalAvailableStock = resources.reduce(
    (sum, r) => sum + calculateResourceAvailable(r),
    0
  );

  return {
    activeIncidents,
    pendingReviews,
    verifiedContributions,
    activeAllocations,
    pendingDeliveries,
    openCorrectionsCount,
    criticalShortages,
    totalAvailableStock,
    totalDonationsCaptured: publicSummary.totalDonationsCaptured,
    overallFulfilmentPercentage: publicSummary.overallFulfilmentPercentage,
  };
}

async function getIncidentsReport() {
  const incidents = await Incident.find({}).sort({ createdAt: -1 }).lean();
  const report = [];
  for (const inc of incidents) {
    const [needCount, resourceCount, allocationCount, needs] = await Promise.all([
      Need.countDocuments({ incidentId: inc._id }),
      Resource.countDocuments({ incidentId: inc._id }),
      Allocation.countDocuments({ incidentId: inc._id, status: { $ne: 'CANCELLED' } }),
      Need.find({ incidentId: inc._id }).lean(),
    ]);
    const required = needs.reduce((s, n) => s + (n.requiredQuantity || 0), 0);
    const received = needs.reduce((s, n) => s + (n.receivedQuantity || 0), 0);
    report.push({
      incidentCode: inc.incidentCode,
      title: inc.title,
      category: inc.category,
      severity: inc.severity,
      status: inc.status,
      district: inc.location?.district || '',
      state: inc.location?.state || '',
      needCount,
      resourceCount,
      allocationCount,
      totalRequired: required,
      totalReceived: received,
      fulfilmentPercent: required > 0 ? Math.round((received / required) * 100) : 0,
    });
  }
  return report;
}

async function getResourcesReport() {
  const resources = await Resource.find({})
    .populate('incidentId', 'incidentCode title')
    .sort({ createdAt: -1 })
    .lean();

  return resources.map((r) => ({
    incidentCode: r.incidentId?.incidentCode || 'GENERAL',
    category: r.category,
    itemName: r.itemName,
    providerName: r.providerName,
    organization: r.organization || '',
    verifiedQuantity: r.verifiedQuantity,
    reservedQuantity: r.reservedQuantity,
    allocatedQuantity: r.allocatedQuantity,
    dispatchedQuantity: r.dispatchedQuantity,
    receivedQuantity: r.receivedQuantity,
    availableQuantity: calculateResourceAvailable(r),
    unit: r.unit,
    availabilityStatus: r.availabilityStatus,
  }));
}

async function getFulfilmentReport() {
  const needs = await Need.find({})
    .populate('incidentId', 'incidentCode title')
    .sort({ createdAt: -1 })
    .lean();

  return needs.map((n) => {
    const m = calculateNeedMetrics(n);
    return {
      incidentCode: n.incidentId?.incidentCode || '',
      incidentTitle: n.incidentId?.title || '',
      category: n.category,
      itemName: n.itemName,
      urgency: n.urgency,
      status: n.status,
      unit: n.unit,
      ...m,
    };
  });
}

function toCsv(rows) {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ].join('\n');
}

async function getPublicFundUsage(query = {}) {
  const mongoose = require('mongoose');
  const donMatch = { paymentStatus: { $in: ['CAPTURED', 'PARTIALLY_REFUNDED'] } };
  const usageFilter = {};
  if (query.incidentId && mongoose.Types.ObjectId.isValid(query.incidentId)) {
    const oid = new mongoose.Types.ObjectId(query.incidentId);
    donMatch.incidentId = oid;
    usageFilter.incidentId = oid;
  }
  if (query.campaignId && mongoose.Types.ObjectId.isValid(query.campaignId)) {
    const cid = new mongoose.Types.ObjectId(query.campaignId);
    donMatch.campaignId = cid;
    usageFilter.campaignId = cid;
  }

  const [capturedAgg, byCategory, disbursements] = await Promise.all([
    Donation.aggregate([
      { $match: donMatch },
      {
        $group: {
          _id: null,
          totalCaptured: {
            $sum: { $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }] },
          },
        },
      },
    ]),
    FundUsage.aggregate([
      { $match: usageFilter },
      {
        $group: {
          _id: '$category',
          amount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { amount: -1 } },
    ]),
    FundUsage.find(usageFilter)
      .populate('incidentId', 'incidentCode title')
      .populate('campaignId', 'title')
      .sort({ disbursedAt: -1 })
      .limit(50)
      .lean(),
  ]);

  const totalCapturedFunds = capturedAgg[0]?.totalCaptured || 0;
  const totalDisbursedFunds = byCategory.reduce((s, r) => s + (r.amount || 0), 0);

  return {
    summary: {
      totalCapturedFunds,
      totalDisbursedFunds,
      remainingUnspentFunds: Math.max(0, totalCapturedFunds - totalDisbursedFunds),
      utilizationPercentage:
        totalCapturedFunds > 0
          ? Math.min(100, Math.round((totalDisbursedFunds / totalCapturedFunds) * 100))
          : 0,
    },
    byCategory,
    disbursements,
  };
}

module.exports = {
  getPublicSummary,
  getPublicShortages,
  getPublicContributions,
  getPublicAllocationsProgress,
  getPublicTimeline,
  getPublicFundUsage,
  getAdminDashboardSummary,
  getIncidentsReport,
  getResourcesReport,
  getFulfilmentReport,
  toCsv,
};
