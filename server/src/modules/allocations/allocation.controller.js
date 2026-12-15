const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const allocationService = require('./allocation.service');

const createAllocation = asyncHandler(async (req, res) => {
  const allocation = await allocationService.createAllocation(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 201, 'Allocation created successfully', allocation);
});

const listAllocations = asyncHandler(async (req, res) => {
  const { items, meta } = await allocationService.listAllocations(req.query);
  return sendSuccess(res, 200, 'Allocations retrieved successfully', items, meta);
});

const getAllocation = asyncHandler(async (req, res) => {
  const allocation = await allocationService.getAllocationById(req.params.id);
  return sendSuccess(res, 200, 'Allocation details retrieved', allocation);
});

const approveAllocation = asyncHandler(async (req, res) => {
  const allocation = await allocationService.approveAllocation(
    req.params.id,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Allocation approved successfully', allocation);
});

const cancelAllocation = asyncHandler(async (req, res) => {
  const allocation = await allocationService.cancelAllocation(
    req.params.id,
    req.body.reason,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Allocation cancelled successfully', allocation);
});

module.exports = {
  createAllocation,
  listAllocations,
  getAllocation,
  approveAllocation,
  cancelAllocation,
};
