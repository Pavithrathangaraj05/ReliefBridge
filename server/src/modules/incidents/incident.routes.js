const express = require('express');
const incidentController = require('./incident.controller');

const router = express.Router();

router.get('/', incidentController.listPublicIncidents);
router.get('/:id', incidentController.getPublicIncident);
router.get('/:id/needs', incidentController.getIncidentNeeds);
router.get('/:id/resources', incidentController.getIncidentResources);
router.get('/:id/summary', incidentController.getIncidentSummary);

module.exports = router;
