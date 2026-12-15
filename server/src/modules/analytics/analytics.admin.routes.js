const express = require('express');
const analyticsController = require('./analytics.controller');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/dashboard/summary', analyticsController.getAdminSummary);
router.get('/reports/incidents', analyticsController.getIncidentsReport);
router.get('/reports/resources', analyticsController.getResourcesReport);
router.get('/reports/fulfilment', analyticsController.getFulfilmentReport);

module.exports = router;
