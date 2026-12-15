const express = require('express');
const auditController = require('./audit.controller');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.get('/', authenticateAdmin, requireAdminRole, auditController.getAuditLogs);

module.exports = router;
