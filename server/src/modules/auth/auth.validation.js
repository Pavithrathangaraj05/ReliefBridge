const { z } = require('zod');

const adminLoginSchema = z.object({
  email: z.string().trim().email('Valid institutional email is required'),
  password: z.string().min(6, 'Password is required'),
});

const adminVerifyOtpSchema = z.object({
  challengeToken: z.string().min(10).optional(),
  email: z.string().trim().email().optional(),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

const adminRefreshSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required'),
});

module.exports = {
  adminLoginSchema,
  adminVerifyOtpSchema,
  adminRefreshSchema,
};
