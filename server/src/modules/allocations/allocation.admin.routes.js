const express = require('express');
const allocationController = require('./allocation.controller');
const allocationValidation = require('./allocation.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/', allocationController.listAllocations);
router.post(
  '/',
  validate(allocationValidation.createAllocationSchema),
  allocationController.createAllocation
);
router.get('/:id', allocationController.getAllocation);
router.patch('/:id/approve', allocationController.approveAllocation);
router.patch(
  '/:id/cancel',
  validate(allocationValidation.cancelAllocationSchema),
  allocationController.cancelAllocation
);

module.exports = router;
