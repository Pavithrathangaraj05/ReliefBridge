const express = require('express');
const donationController = require('./donation.controller');
const donationValidation = require('./donation.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/summary', donationController.getAdminDonationsSummary);
router.get('/fund-usage', donationController.listFundUsage);
router.post(
  '/fund-usage',
  validate(donationValidation.createFundUsageSchema),
  donationController.recordFundUsage
);
router.get('/', donationController.listAdminDonations);
router.post('/:id/refund', validate(donationValidation.refundSchema), donationController.refundDonation);

module.exports = router;
