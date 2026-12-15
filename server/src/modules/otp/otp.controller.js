const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const otpService = require('./otp.service');

const requestPublicOtp = asyncHandler(async (req, res) => {
  const result = await otpService.requestOtp({
    ...req.body,
    requestIp: req.ip,
  });
  return sendSuccess(res, 200, 'OTP generated and dispatched', result);
});

const verifyPublicOtp = asyncHandler(async (req, res) => {
  const result = await otpService.verifyOtp(req.body);
  return sendSuccess(res, 200, 'Contact verified successfully', result);
});

module.exports = {
  requestPublicOtp,
  verifyPublicOtp,
};
