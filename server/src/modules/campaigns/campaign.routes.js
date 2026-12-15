const express = require('express');
const campaignController = require('./campaign.controller');

const router = express.Router();

router.get('/', campaignController.listPublicCampaigns);
router.get('/:id', campaignController.getPublicCampaign);

module.exports = router;
