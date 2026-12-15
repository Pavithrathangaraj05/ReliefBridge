const Donation = require('./donation.model');
const FundUsage = require('./fundUsage.model');
const Campaign = require('../campaigns/campaign.model');
const razorpayConfig = require('../../config/razorpay');
const auditService = require('../audit/audit.service');
const notificationService = require('../notifications/notification.service');
const generateReference = require('../../utils/generateReference');
const { parsePagination } = require('../../utils/pagination');
const ApiError = require('../../utils/ApiError');

async function createDonationOrder({ campaignId, amount }, verifiedContact) {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign || campaign.status !== 'ACTIVE') {
    throw new ApiError(400, 'Selected fundraising campaign is not active');
  }

  const donationReference = generateReference('DON');
  const client = razorpayConfig.getClient();

  const order = await client.instance.orders.create({
    amount: Math.round(amount * 100), // paise
    currency: campaign.currency || 'INR',
    receipt: donationReference,
    notes: {
      campaignId: campaign._id.toString(),
      incidentId: campaign.incidentId.toString(),
      simulatedTestMode: 'true',
    },
  });

  const donation = await Donation.create({
    donationReference,
    incidentId: campaign.incidentId,
    campaignId: campaign._id,
    donor: {
      name: verifiedContact.donorName || 'Verified Donor',
      contact: verifiedContact.contact,
      contactType: verifiedContact.contactType,
    },
    amount,
    currency: campaign.currency || 'INR',
    gateway: 'RAZORPAY',
    gatewayOrderId: order.id,
    paymentStatus: 'PENDING',
    isSimulatedTestMode: true,
  });

  return {
    donationReference: donation.donationReference,
    donationId: donation._id,
    orderId: order.id,
    amount: order.amount,
    amountInr: amount,
    currency: order.currency,
    keyId: client.keyId,
    isSimulatedAdapter: client.isSimulatedAdapter,
    campaignTitle: campaign.title,
  };
}

async function markCapturedDonation(donation, paymentId, sourceLabel = 'CHECKOUT_SIGNATURE') {
  if (donation.paymentStatus === 'CAPTURED') {
    return donation;
  }
  donation.gatewayPaymentId = paymentId || donation.gatewayPaymentId;
  donation.paymentStatus = 'CAPTURED';
  donation.capturedAt = donation.capturedAt || new Date();
  if (!donation.receiptNumber) {
    donation.receiptNumber = generateReference('RCP');
  }
  await donation.save();

  await notificationService.sendNotification({
    recipient: donation.donor.contact,
    channel: donation.donor.contactType === 'EMAIL' ? 'EMAIL' : 'SMS',
    title: `ReliefBridge Test-Mode Donation Receipt (${donation.receiptNumber})`,
    message: `Your test-mode donation of INR ${donation.amount} (Ref: ${donation.donationReference}) has been captured via ${sourceLabel}. Receipt: ${donation.receiptNumber}.`,
    referenceId: donation._id,
    referenceCode: donation.donationReference,
  });

  await auditService.recordAudit({
    actorType: 'SYSTEM',
    action: 'DONATION_CAPTURED',
    entityType: 'Donation',
    entityId: donation._id,
    after: {
      donationReference: donation.donationReference,
      receiptNumber: donation.receiptNumber,
      amount: donation.amount,
      sourceLabel,
    },
  });

  return donation;
}

async function verifyPayment({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  const donation = await Donation.findOne({ gatewayOrderId: razorpay_order_id });
  if (!donation) {
    throw new ApiError(404, 'Donation order not found');
  }

  const isValid = razorpayConfig.verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!isValid) {
    await auditService.recordAudit({
      actorType: 'SYSTEM',
      action: 'DONATION_SIGNATURE_INVALID',
      entityType: 'Donation',
      entityId: donation._id,
      after: { razorpay_order_id, razorpay_payment_id },
      reason: 'Signature verification failed',
    });
    throw new ApiError(400, 'Invalid payment signature. Payment remains unconfirmed.');
  }

  const updated = await markCapturedDonation(
    donation,
    razorpay_payment_id,
    'CHECKOUT_SIGNATURE'
  );

  return {
    donationReference: updated.donationReference,
    paymentStatus: updated.paymentStatus,
    receiptNumber: updated.receiptNumber,
    amount: updated.amount,
    currency: updated.currency,
    capturedAt: updated.capturedAt,
  };
}

async function handleRazorpayWebhook({ rawBody, signature, eventId, payload }) {
  const isValid = razorpayConfig.verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    throw new ApiError(401, 'Invalid Razorpay webhook signature');
  }

  const eventType = payload?.event;
  const paymentEntity = payload?.payload?.payment?.entity || {};
  const orderId = paymentEntity.order_id;
  const paymentId = paymentEntity.id;

  if (!orderId) {
    return { ignored: true, reason: 'No order_id in webhook payload' };
  }

  const dedupeKey = eventId || `${eventType}:${orderId}:${paymentId || 'none'}`;
  const donation = await Donation.findOne({ gatewayOrderId: orderId });
  if (!donation) {
    return { ignored: true, reason: 'Donation record not found for order' };
  }

  if (donation.webhookEventsProcessed.includes(dedupeKey)) {
    return { duplicate: true, donationReference: donation.donationReference };
  }

  // Atomically claim event key so concurrent duplicate webhooks cannot double-process
  const claimed = await Donation.findOneAndUpdate(
    { _id: donation._id, webhookEventsProcessed: { $ne: dedupeKey } },
    { $addToSet: { webhookEventsProcessed: dedupeKey } },
    { new: true }
  );
  if (!claimed) {
    return { duplicate: true, donationReference: donation.donationReference };
  }

  if (eventType === 'payment.captured') {
    await markCapturedDonation(claimed, paymentId, 'RAZORPAY_WEBHOOK');
  } else if (eventType === 'payment.authorized') {
    if (claimed.paymentStatus === 'PENDING') {
      claimed.paymentStatus = 'AUTHORIZED';
      claimed.gatewayPaymentId = paymentId || claimed.gatewayPaymentId;
      await claimed.save();
    }
  } else if (eventType === 'payment.failed') {
    if (!['CAPTURED', 'REFUNDED', 'PARTIALLY_REFUNDED'].includes(claimed.paymentStatus)) {
      claimed.paymentStatus = 'FAILED';
      claimed.gatewayPaymentId = paymentId || claimed.gatewayPaymentId;
      await claimed.save();

      await notificationService.sendNotification({
        recipient: claimed.donor.contact,
        channel: claimed.donor.contactType === 'EMAIL' ? 'EMAIL' : 'SMS',
        title: `Payment Failed (${claimed.donationReference})`,
        message: `Your test-mode payment for ${claimed.donationReference} did not succeed. No funds were captured.`,
        referenceId: claimed._id,
        referenceCode: claimed.donationReference,
      });
    }
  }

  return {
    processed: true,
    eventType,
    donationReference: claimed.donationReference,
    paymentStatus: claimed.paymentStatus,
  };
}

async function trackDonation(reference, verifiedContact) {
  const code = String(reference || '').trim().toUpperCase();
  const donation = await Donation.findOne({ donationReference: code })
    .populate('campaignId', 'title')
    .populate('incidentId', 'title incidentCode')
    .lean();

  if (!donation) throw new ApiError(404, 'Donation record not found');
  if (donation.donor.contact !== verifiedContact.contact) {
    throw new ApiError(403, 'Verified contact does not match the donor on this record');
  }

  return donation;
}

async function getDonationReceipt(idOrRef) {
  const query = /^[0-9a-fA-F]{24}$/.test(idOrRef)
    ? { _id: idOrRef }
    : {
        $or: [
          { donationReference: String(idOrRef).toUpperCase() },
          { receiptNumber: String(idOrRef).toUpperCase() },
        ],
      };

  const donation = await Donation.findOne(query)
    .populate('campaignId', 'title isSimulated')
    .populate('incidentId', 'title incidentCode')
    .lean();

  if (!donation) throw new ApiError(404, 'Donation not found');
  if (!['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(donation.paymentStatus)) {
    throw new ApiError(400, 'Receipt is only available for captured donations');
  }

  return {
    receiptNumber: donation.receiptNumber,
    donationReference: donation.donationReference,
    donorName: donation.donor.name,
    amount: donation.amount,
    refundedAmount: donation.refundedAmount,
    currency: donation.currency,
    paymentStatus: donation.paymentStatus,
    capturedAt: donation.capturedAt,
    campaign: donation.campaignId,
    incident: donation.incidentId,
    isSimulatedTestMode: donation.isSimulatedTestMode,
    disclaimer: 'Simulated test-mode receipt issued by District Relief Coordination Office demo prototype.',
  };
}

async function listAdminDonations(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.paymentStatus) filter.paymentStatus = String(query.paymentStatus).toUpperCase();
  if (query.campaignId) filter.campaignId = query.campaignId;
  if (query.search) {
    const rx = new RegExp(String(query.search), 'i');
    filter.$or = [{ donationReference: rx }, { receiptNumber: rx }, { 'donor.name': rx }];
  }

  const [items, total] = await Promise.all([
    Donation.find(filter)
      .populate('campaignId', 'title')
      .populate('incidentId', 'title incidentCode')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Donation.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getDonationsSummary() {
  const grouped = await Donation.aggregate([
    {
      $group: {
        _id: '$paymentStatus',
        count: { $sum: 1 },
        totalAmount: { $sum: '$amount' },
        totalRefunded: { $sum: { $ifNull: ['$refundedAmount', 0] } },
      },
    },
  ]);

  const byStatus = grouped.reduce((acc, g) => {
    acc[g._id] = { count: g.count, totalAmount: g.totalAmount, totalRefunded: g.totalRefunded };
    return acc;
  }, {});

  const capturedGross = (byStatus.CAPTURED?.totalAmount || 0) + (byStatus.PARTIALLY_REFUNDED?.totalAmount || 0);
  const capturedRefunded =
    (byStatus.CAPTURED?.totalRefunded || 0) + (byStatus.PARTIALLY_REFUNDED?.totalRefunded || 0);

  return {
    totalCapturedNetAmount: Math.max(0, capturedGross - capturedRefunded),
    totalCapturedCount: (byStatus.CAPTURED?.count || 0) + (byStatus.PARTIALLY_REFUNDED?.count || 0),
    byStatus,
  };
}

async function refundDonation(id, { amount, reason }, adminId, ipAddress = '', requestId = '') {
  const donation = await Donation.findById(id);
  if (!donation) throw new ApiError(404, 'Donation not found');
  if (!['CAPTURED', 'PARTIALLY_REFUNDED'].includes(donation.paymentStatus)) {
    throw new ApiError(400, 'Only captured donations can be refunded');
  }

  const maxRefundable = donation.amount - (donation.refundedAmount || 0);
  const refundAmount = amount || maxRefundable;
  if (refundAmount <= 0 || refundAmount > maxRefundable) {
    throw new ApiError(400, `Refund amount must be between 1 and ${maxRefundable}`);
  }

  const client = razorpayConfig.getClient();
  if (donation.gatewayPaymentId) {
    await client.instance.payments.refund(donation.gatewayPaymentId, {
      amount: Math.round(refundAmount * 100),
      notes: { reason },
    });
  }

  const before = {
    paymentStatus: donation.paymentStatus,
    refundedAmount: donation.refundedAmount,
  };

  donation.refundedAmount = (donation.refundedAmount || 0) + refundAmount;
  donation.refundReason = reason;
  donation.paymentStatus =
    donation.refundedAmount >= donation.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
  await donation.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'DONATION_REFUNDED',
    entityType: 'Donation',
    entityId: donation._id,
    before,
    after: {
      paymentStatus: donation.paymentStatus,
      refundedAmount: donation.refundedAmount,
    },
    reason,
    ipAddress,
    requestId,
  });

  return donation;
}

async function recordFundUsage(payload, adminId, ipAddress = '', requestId = '') {
  const campaign = await Campaign.findById(payload.campaignId);
  if (!campaign) throw new ApiError(404, 'Campaign not found');

  const [capturedAgg, spentAgg] = await Promise.all([
    Donation.aggregate([
      {
        $match: {
          campaignId: campaign._id,
          paymentStatus: { $in: ['CAPTURED', 'PARTIALLY_REFUNDED'] },
        },
      },
      {
        $group: {
          _id: null,
          netCaptured: { $sum: { $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }] } },
        },
      },
    ]),
    FundUsage.aggregate([
      { $match: { campaignId: campaign._id } },
      { $group: { _id: null, totalSpent: { $sum: '$amount' } } },
    ]),
  ]);

  const netCaptured = capturedAgg[0]?.netCaptured || 0;
  const totalSpent = spentAgg[0]?.totalSpent || 0;
  const remaining = Math.max(0, netCaptured - totalSpent);

  if (payload.amount > remaining) {
    throw new ApiError(
      400,
      `Disbursement amount (INR ${payload.amount}) exceeds available campaign balance (INR ${remaining})`
    );
  }

  const usageCode = generateReference('FND');
  const usage = await FundUsage.create({
    usageCode,
    incidentId: campaign.incidentId,
    campaignId: campaign._id,
    title: payload.title,
    category: payload.category,
    amount: payload.amount,
    vendorOrPartner: payload.vendorOrPartner,
    voucherReference: payload.voucherReference || '',
    notes: payload.notes || '',
    recordedBy: adminId,
    isSimulated: campaign.isSimulated,
  });

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'FUND_USAGE_RECORDED',
    entityType: 'FundUsage',
    entityId: usage._id,
    after: {
      usageCode,
      campaignId: campaign._id,
      amount: usage.amount,
      vendorOrPartner: usage.vendorOrPartner,
    },
    ipAddress,
    requestId,
  });

  return usage;
}

async function listFundUsage(query = {}) {
  const filter = {};
  if (query.incidentId) filter.incidentId = query.incidentId;
  if (query.campaignId) filter.campaignId = query.campaignId;

  const items = await FundUsage.find(filter)
    .populate('incidentId', 'title incidentCode')
    .populate('campaignId', 'title')
    .sort({ disbursedAt: -1 })
    .lean();

  return items;
}

module.exports = {
  createDonationOrder,
  verifyPayment,
  handleRazorpayWebhook,
  trackDonation,
  getDonationReceipt,
  listAdminDonations,
  getDonationsSummary,
  refundDonation,
  recordFundUsage,
  listFundUsage,
};
