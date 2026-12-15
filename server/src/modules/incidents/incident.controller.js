const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const incidentService = require('./incident.service');

const listPublicIncidents = asyncHandler(async (req, res) => {
  const { items, meta } = await incidentService.listPublicIncidents(req.query);
  return sendSuccess(res, 200, 'Incidents retrieved successfully', items, meta);
});

const listAdminIncidents = asyncHandler(async (req, res) => {
  const { items, meta } = await incidentService.listAllIncidentsAdmin(req.query);
  return sendSuccess(res, 200, 'All incidents retrieved successfully', items, meta);
});

const getPublicIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.params.id, { includeDrafts: false });
  return sendSuccess(res, 200, 'Incident retrieved successfully', incident);
});

const getIncidentNeeds = asyncHandler(async (req, res) => {
  const { items, meta } = await incidentService.getIncidentNeeds(req.params.id, req.query);
  return sendSuccess(res, 200, 'Verified needs retrieved successfully', items, meta);
});

const getIncidentResources = asyncHandler(async (req, res) => {
  const { items, meta } = await incidentService.getIncidentPublicResources(req.params.id, req.query);
  return sendSuccess(res, 200, 'Public-safe resources retrieved successfully', items, meta);
});

const getIncidentSummary = asyncHandler(async (req, res) => {
  const summary = await incidentService.getIncidentSummary(req.params.id);
  return sendSuccess(res, 200, 'Incident summary retrieved successfully', summary);
});

const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.createIncident(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 201, 'Incident created successfully', incident);
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncident(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Incident updated successfully', incident);
});

const changeIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await incidentService.changeIncidentStatus(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Incident status updated successfully', incident);
});

const publishIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.publishIncident(
    req.params.id,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Incident published successfully', incident);
});

const deleteIncident = asyncHandler(async (req, res) => {
  const result = await incidentService.deleteOrArchiveIncident(
    req.params.id,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(
    res,
    200,
    result.deleted ? 'Draft incident deleted' : 'Published incident archived',
    result
  );
});

module.exports = {
  listPublicIncidents,
  listAdminIncidents,
  getPublicIncident,
  getIncidentNeeds,
  getIncidentResources,
  getIncidentSummary,
  createIncident,
  updateIncident,
  changeIncidentStatus,
  publishIncident,
  deleteIncident,
};
