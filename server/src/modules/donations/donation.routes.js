const express = require('express');
const donationController = require('./donation.controller');
const donationValidation = require('./donation.validation');
const validate = require('../../middleware/validation.middleware');
const { requireOtpVerification } = require('../../middleware/otpToken.middleware');
const { submissionLimiter } = require('../../middleware/rateLimit.middleware');

const router = express.Router();

router.post(
  '/create-order',
  submissionLimiter,
  requireOtpVerification('donation'),
  validate(donationValidation.createOrderSchema),
  donationController.createOrder
);

router.post(
  '/verify-payment',
  validate(donationValidation.verifyPaymentSchema),
  donationController.verifyPayment
);

router.post('/webhook/razorpay', donationController.razorpayWebhook);

router.get(
  '/track/:reference',
  requireOtpVerification('donation_tracking', { singleUse: false }),
  donationController.trackDonation
);

router.get('/receipt/:id', donationController.getReceipt);

module.exports = router;
