const express = require('express');
const incidentController = require('./incident.controller');
const incidentValidation = require('./incident.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/', incidentController.listAdminIncidents);
router.post('/', validate(incidentValidation.createIncidentSchema), incidentController.createIncident);
router.patch('/:id', validate(incidentValidation.updateIncidentSchema), incidentController.updateIncident);
router.patch(
  '/:id/status',
  validate(incidentValidation.changeIncidentStatusSchema),
  incidentController.changeIncidentStatus
);
router.post('/:id/publish', incidentController.publishIncident);
router.delete('/:id', incidentController.deleteIncident);

module.exports = router;
