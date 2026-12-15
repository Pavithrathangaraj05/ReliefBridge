const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const donationService = require('./donation.service');

const createOrder = asyncHandler(async (req, res) => {
  const result = await donationService.createDonationOrder(req.body, {
    ...req.verifiedContact,
    donorName: req.body.donor.name,
  });
  return sendSuccess(res, 201, 'Donation order created', result);
});

const verifyPayment = asyncHandler(async (req, res) => {
  const result = await donationService.verifyPayment(req.body);
  return sendSuccess(res, 200, 'Payment verified and captured', result);
});

const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const eventId = req.headers['x-razorpay-event-id'] || '';
  const rawBody = req.rawBody || JSON.stringify(req.body);

  const result = await donationService.handleRazorpayWebhook({
    rawBody,
    signature,
    eventId,
    payload: req.body,
  });
  return sendSuccess(res, 200, 'Webhook processed', result);
});

const trackDonation = asyncHandler(async (req, res) => {
  const result = await donationService.trackDonation(req.params.reference, req.verifiedContact);
  return sendSuccess(res, 200, 'Donation tracking retrieved', result);
});

const getReceipt = asyncHandler(async (req, res) => {
  const receipt = await donationService.getDonationReceipt(req.params.id);
  return sendSuccess(res, 200, 'Donation receipt retrieved', receipt);
});

const listAdminDonations = asyncHandler(async (req, res) => {
  const { items, meta } = await donationService.listAdminDonations(req.query);
  return sendSuccess(res, 200, 'Donations retrieved', items, meta);
});

const getAdminDonationsSummary = asyncHandler(async (req, res) => {
  const summary = await donationService.getDonationsSummary();
  return sendSuccess(res, 200, 'Donation summary retrieved', summary);
});

const refundDonation = asyncHandler(async (req, res) => {
  const donation = await donationService.refundDonation(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Refund processed', donation);
});

const listFundUsage = asyncHandler(async (req, res) => {
  const items = await donationService.listFundUsage(req.query);
  return sendSuccess(res, 200, 'Fund usage records retrieved', items);
});

const recordFundUsage = asyncHandler(async (req, res) => {
  const item = await donationService.recordFundUsage(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 201, 'Fund usage disbursement recorded', item);
});

module.exports = {
  createOrder,
  verifyPayment,
  razorpayWebhook,
  trackDonation,
  getReceipt,
  listAdminDonations,
  getAdminDonationsSummary,
  refundDonation,
  listFundUsage,
  recordFundUsage,
};
