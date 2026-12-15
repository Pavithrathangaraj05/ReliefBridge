const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const resourceService = require('./resource.service');

const listResources = asyncHandler(async (req, res) => {
  const { items, meta } = await resourceService.listResources(req.query);
  return sendSuccess(res, 200, 'Inventory retrieved successfully', items, meta);
});

const getResource = asyncHandler(async (req, res) => {
  const resource = await resourceService.getResourceById(req.params.id);
  return sendSuccess(res, 200, 'Resource details retrieved', resource);
});

const createResource = asyncHandler(async (req, res) => {
  const resource = await resourceService.createResource(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 201, 'Resource added to inventory', resource);
});

const updateResource = asyncHandler(async (req, res) => {
  const resource = await resourceService.updateResource(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Resource updated successfully', resource);
});

const adjustStock = asyncHandler(async (req, res) => {
  const resource = await resourceService.adjustStock(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Resource stock adjusted', resource);
});

const getShortages = asyncHandler(async (req, res) => {
  const shortages = await resourceService.getShortages(req.query);
  return sendSuccess(res, 200, 'Resource shortages calculated', shortages);
});

const getExpiring = asyncHandler(async (req, res) => {
  const items = await resourceService.getExpiringResources(req.query.days || 14);
  return sendSuccess(res, 200, 'Expiring and expired stock retrieved', items);
});

module.exports = {
  listResources,
  getResource,
  createResource,
  updateResource,
  adjustStock,
  getShortages,
  getExpiring,
};
