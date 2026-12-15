const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const analyticsService = require('./analytics.service');

const getPublicSummary = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getPublicSummary();
  return sendSuccess(res, 200, 'Public dashboard summary retrieved', data);
});

const getPublicShortages = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getPublicShortages();
  return sendSuccess(res, 200, 'Public-safe shortages retrieved', data);
});

const getPublicContributions = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getPublicContributions();
  return sendSuccess(res, 200, 'Public contribution statistics retrieved', data);
});

const getPublicAllocations = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getPublicAllocationsProgress();
  return sendSuccess(res, 200, 'Public allocation progress retrieved', data);
});

const getPublicTimeline = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getPublicTimeline();
  return sendSuccess(res, 200, 'Verified incident timeline retrieved', data);
});

const getPublicFundUsage = asyncHandler(async (req, res) => {
  const data = await analyticsService.getPublicFundUsage(req.query);
  return sendSuccess(res, 200, 'Public monetary fund usage retrieved', data);
});

const getAdminSummary = asyncHandler(async (_req, res) => {
  const data = await analyticsService.getAdminDashboardSummary();
  return sendSuccess(res, 200, 'Admin dashboard summary retrieved', data);
});

const getIncidentsReport = asyncHandler(async (req, res) => {
  const data = await analyticsService.getIncidentsReport();
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="incidents-report.csv"');
    return res.status(200).send(analyticsService.toCsv(data));
  }
  return sendSuccess(res, 200, 'Incidents report generated', data);
});

const getResourcesReport = asyncHandler(async (req, res) => {
  const data = await analyticsService.getResourcesReport();
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="resources-report.csv"');
    return res.status(200).send(analyticsService.toCsv(data));
  }
  return sendSuccess(res, 200, 'Resources utilization report generated', data);
});

const getFulfilmentReport = asyncHandler(async (req, res) => {
  const data = await analyticsService.getFulfilmentReport();
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="fulfilment-report.csv"');
    return res.status(200).send(analyticsService.toCsv(data));
  }
  return sendSuccess(res, 200, 'Fulfilment report generated', data);
});

module.exports = {
  getPublicSummary,
  getPublicShortages,
  getPublicContributions,
  getPublicAllocations,
  getPublicTimeline,
  getPublicFundUsage,
  getAdminSummary,
  getIncidentsReport,
  getResourcesReport,
  getFulfilmentReport,
};
