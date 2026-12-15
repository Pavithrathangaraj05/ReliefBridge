const express = require('express');
const deliveryController = require('./delivery.controller');
const deliveryValidation = require('./delivery.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');
const { uploadMiddleware } = require('../../config/storage');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/', deliveryController.listDeliveries);
router.post(
  '/',
  validate(deliveryValidation.createDeliverySchema),
  deliveryController.createDelivery
);
router.get('/:id', deliveryController.getDelivery);
router.patch(
  '/:id/dispatch',
  uploadMiddleware.array('files', 3),
  validate(deliveryValidation.dispatchDeliverySchema),
  deliveryController.dispatchDelivery
);
router.patch(
  '/:id/receive',
  uploadMiddleware.array('files', 3),
  validate(deliveryValidation.receiveDeliverySchema),
  deliveryController.receiveDelivery
);
router.patch(
  '/:id/failure',
  validate(deliveryValidation.failDeliverySchema),
  deliveryController.failDelivery
);

module.exports = router;
