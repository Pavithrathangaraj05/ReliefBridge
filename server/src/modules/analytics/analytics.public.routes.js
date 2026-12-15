const express = require('express');
const analyticsController = require('./analytics.controller');

const router = express.Router();

router.get('/summary', analyticsController.getPublicSummary);
router.get('/shortages', analyticsController.getPublicShortages);
router.get('/contributions', analyticsController.getPublicContributions);
router.get('/allocations', analyticsController.getPublicAllocations);
router.get('/timeline', analyticsController.getPublicTimeline);
router.get('/fund-usage', analyticsController.getPublicFundUsage);

module.exports = router;
