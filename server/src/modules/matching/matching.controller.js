const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const matchingService = require('./matching.service');

const getSuggestions = asyncHandler(async (req, res) => {
  const suggestions = await matchingService.generateSuggestions(req.query);
  return sendSuccess(res, 200, 'Matching suggestions generated', suggestions);
});

const getMatchesForNeed = asyncHandler(async (req, res) => {
  const result = await matchingService.findMatchesForNeed(req.params.id, req.query);
  return sendSuccess(res, 200, 'Resource matches calculated', result.matches, {
    need: result.need,
  });
});

module.exports = {
  getSuggestions,
  getMatchesForNeed,
};
