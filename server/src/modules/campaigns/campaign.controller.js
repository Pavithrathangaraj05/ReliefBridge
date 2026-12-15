const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const campaignService = require('./campaign.service');

const listPublicCampaigns = asyncHandler(async (req, res) => {
  const { items, meta } = await campaignService.listPublicCampaigns(req.query);
  return sendSuccess(res, 200, 'Campaigns retrieved successfully', items, meta);
});

const getPublicCampaign = asyncHandler(async (req, res) => {
  const campaign = await campaignService.getCampaignById(req.params.id);
  return sendSuccess(res, 200, 'Campaign details retrieved', campaign);
});

const listAdminCampaigns = asyncHandler(async (req, res) => {
  const { items, meta } = await campaignService.listAdminCampaigns(req.query);
  return sendSuccess(res, 200, 'Admin campaigns retrieved', items, meta);
});

const createCampaign = asyncHandler(async (req, res) => {
  const campaign = await campaignService.createCampaign(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 201, 'Campaign created successfully', campaign);
});

const updateCampaign = asyncHandler(async (req, res) => {
  const campaign = await campaignService.updateCampaign(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Campaign updated successfully', campaign);
});

module.exports = {
  listPublicCampaigns,
  getPublicCampaign,
  listAdminCampaigns,
  createCampaign,
  updateCampaign,
};
