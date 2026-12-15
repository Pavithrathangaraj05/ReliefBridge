const express = require('express');
const campaignController = require('./campaign.controller');
const campaignValidation = require('./campaign.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/', campaignController.listAdminCampaigns);
router.post('/', validate(campaignValidation.createCampaignSchema), campaignController.createCampaign);
router.patch('/:id', validate(campaignValidation.updateCampaignSchema), campaignController.updateCampaign);

module.exports = router;
