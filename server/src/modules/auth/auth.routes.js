const express = require('express');
const otpController = require('../otp/otp.controller');
const otpValidation = require('../otp/otp.validation');
const authController = require('./auth.controller');
const authValidation = require('./auth.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');
const { otpLimiter, authLimiter } = require('../../middleware/rateLimit.middleware');

const router = express.Router();

// Public OTP endpoints
router.post(
  '/public/request-otp',
  otpLimiter,
  validate(otpValidation.requestOtpSchema),
  otpController.requestPublicOtp
);
router.post(
  '/public/verify-otp',
  otpLimiter,
  validate(otpValidation.verifyOtpSchema),
  otpController.verifyPublicOtp
);

// Admin authentication endpoints
router.post(
  '/admin/login',
  authLimiter,
  validate(authValidation.adminLoginSchema),
  authController.adminLogin
);
router.post(
  '/admin/verify-otp',
  authLimiter,
  validate(authValidation.adminVerifyOtpSchema),
  authController.adminVerifyOtp
);
router.post(
  '/admin/refresh',
  authLimiter,
  validate(authValidation.adminRefreshSchema),
  authController.adminRefresh
);
router.post('/admin/logout', authenticateAdmin, authController.adminLogout);
router.get('/admin/me', authenticateAdmin, requireAdminRole, authController.getAdminMe);

module.exports = router;
