const mongoose = require('mongoose');

const otpVerificationSchema = new mongoose.Schema(
  {
    contact: { type: String, required: true, trim: true, lowercase: true },
    contactType: {
      type: String,
      enum: ['EMAIL', 'PHONE'],
      required: true,
    },
    purpose: {
      type: String,
      enum: [
        'need_submission',
        'resource_submission',
        'ground_report',
        'volunteer_registration',
        'donation',
        'submission_tracking',
        'donation_tracking',
        'admin_mfa',
      ],
      required: true,
    },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    expiresAt: { type: Date, required: true },
    verifiedAt: { type: Date, default: null },
    consumedAt: { type: Date, default: null },
    invalidatedAt: { type: Date, default: null },
    requestIp: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'otpVerifications',
  }
);

otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpVerificationSchema.index({ contact: 1, purpose: 1, createdAt: -1 });

module.exports = mongoose.model('OTPVerification', otpVerificationSchema);
