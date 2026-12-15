const { z } = require('zod');
const { OTP_PURPOSES } = require('./otp.service');

const publicPurposes = OTP_PURPOSES.filter((p) => p !== 'admin_mfa');

const requestOtpSchema = z.object({
  contact: z.string().trim().min(5, 'Contact is required').max(120),
  contactType: z.enum(['EMAIL', 'PHONE']).optional(),
  purpose: z.enum(publicPurposes),
});

const verifyOtpSchema = z.object({
  contact: z.string().trim().min(5, 'Contact is required').max(120),
  contactType: z.enum(['EMAIL', 'PHONE']).optional(),
  purpose: z.enum(publicPurposes),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

module.exports = {
  requestOtpSchema,
  verifyOtpSchema,
};
