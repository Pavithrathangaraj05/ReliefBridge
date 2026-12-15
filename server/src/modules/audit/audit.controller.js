const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const auditService = require('./audit.service');

const getAuditLogs = asyncHandler(async (req, res) => {
  const { items, meta } = await auditService.listAuditLogs(req.query);
  return sendSuccess(res, 200, 'Audit logs retrieved successfully', items, meta);
});

module.exports = { getAuditLogs };
