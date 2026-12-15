const express = require('express');
const matchingController = require('../matching/matching.controller');
const Need = require('./need.model');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const { calculateNeedMetrics } = require('../../utils/calculateShortage');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.incidentId) filter.incidentId = req.query.incidentId;
    if (req.query.status) filter.status = String(req.query.status).toUpperCase();
    const needs = await Need.find(filter)
      .populate('incidentId', 'title incidentCode severity')
      .sort({ createdAt: -1 })
      .lean();
    const enriched = needs.map((n) => ({ ...n, ...calculateNeedMetrics(n) }));
    return sendSuccess(res, 200, 'Verified needs retrieved', enriched);
  })
);

router.get('/:id/matches', matchingController.getMatchesForNeed);

module.exports = router;
