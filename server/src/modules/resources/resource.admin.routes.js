const express = require('express');
const resourceController = require('./resource.controller');
const resourceValidation = require('./resource.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/shortages', resourceController.getShortages);
router.get('/expiring', resourceController.getExpiring);
router.get('/', resourceController.listResources);
router.post('/', validate(resourceValidation.createResourceSchema), resourceController.createResource);
router.get('/:id', resourceController.getResource);
router.patch('/:id', validate(resourceValidation.updateResourceSchema), resourceController.updateResource);
router.post('/:id/adjust-stock', validate(resourceValidation.adjustStockSchema), resourceController.adjustStock);

module.exports = router;
