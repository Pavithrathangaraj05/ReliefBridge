const express = require('express');
const matchingController = require('./matching.controller');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/suggestions', matchingController.getSuggestions);

module.exports = router;
