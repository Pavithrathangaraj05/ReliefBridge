const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const authService = require('./auth.service');

const adminLogin = asyncHandler(async (req, res) => {
  const result = await authService.loginAdmin({
    ...req.body,
    ipAddress: req.ip,
  });
  return sendSuccess(res, 200, 'MFA verification code sent to institutional email', result);
});

const adminVerifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyAdminOtp({
    ...req.body,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || '',
  });
  return sendSuccess(res, 200, 'Admin authenticated successfully', result);
});

const adminRefresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshAdminSession(req.body);
  return sendSuccess(res, 200, 'Session refreshed successfully', result);
});

const adminLogout = asyncHandler(async (req, res) => {
  const result = await authService.logoutAdmin({
    sessionId: req.adminSessionId,
    adminId: req.admin?.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, 200, 'Logged out successfully', result);
});

const getAdminMe = asyncHandler(async (req, res) => {
  const profile = await authService.getAdminProfile(req.admin.id);
  return sendSuccess(res, 200, 'Admin profile retrieved', profile);
});

module.exports = {
  adminLogin,
  adminVerifyOtp,
  adminRefresh,
  adminLogout,
  getAdminMe,
};
