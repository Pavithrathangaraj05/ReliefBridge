const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const OTPVerification = require('./otp.model');
const notificationService = require('../notifications/notification.service');
const ApiError = require('../../utils/ApiError');
const env = require('../../config/env');

const OTP_PURPOSES = [
  'need_submission',
  'resource_submission',
  'ground_report',
  'volunteer_registration',
  'donation',
  'submission_tracking',
  'donation_tracking',
  'admin_mfa',
];

function normalizeContact(contact, contactType) {
  const trimmed = String(contact || '').trim();
  if (contactType === 'EMAIL') {
    return trimmed.toLowerCase();
  }
  return trimmed.replace(/[\s()-]/g, '');
}

function inferContactType(contact) {
  return String(contact).includes('@') ? 'EMAIL' : 'PHONE';
}

function hashOtp(otp, contact, purpose) {
  return crypto
    .createHmac('sha256', env.otpTokenSecret)
    .update(`${otp}:${contact}:${purpose}`)
    .digest('hex');
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function requestOtp({ contact, contactType, purpose, requestIp = '', skipCooldown = false }) {
  if (!OTP_PURPOSES.includes(purpose)) {
    throw new ApiError(400, 'Invalid OTP purpose');
  }

  const resolvedType = contactType || inferContactType(contact);
  const normalizedContact = normalizeContact(contact, resolvedType);

  if (resolvedType === 'EMAIL' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact)) {
    throw new ApiError(400, 'Please provide a valid email address');
  }
  if (resolvedType === 'PHONE' && !/^\+?[0-9]{8,15}$/.test(normalizedContact)) {
    throw new ApiError(400, 'Please provide a valid phone number');
  }

  // Enforce resend cooldown
  if (!skipCooldown && env.otp.resendCooldownSeconds > 0 && env.nodeEnv !== 'test') {
    const cooldownCutoff = new Date(Date.now() - env.otp.resendCooldownSeconds * 1000);
    const recent = await OTPVerification.findOne({
      contact: normalizedContact,
      purpose,
      createdAt: { $gt: cooldownCutoff },
    }).sort({ createdAt: -1 });
    if (recent) {
      throw new ApiError(
        429,
        `Please wait ${env.otp.resendCooldownSeconds} seconds before requesting another OTP`
      );
    }
  }

  // Invalidate any previous active OTPs for this contact + purpose
  await OTPVerification.updateMany(
    {
      contact: normalizedContact,
      purpose,
      consumedAt: null,
      invalidatedAt: null,
    },
    { $set: { invalidatedAt: new Date() } }
  );

  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp, normalizedContact, purpose);
  const expiresAt = new Date(Date.now() + env.otp.expiryMinutes * 60 * 1000);

  const record = await OTPVerification.create({
    contact: normalizedContact,
    contactType: resolvedType,
    purpose,
    otpHash,
    attempts: 0,
    maxAttempts: env.otp.maxAttempts,
    expiresAt,
    requestIp,
  });

  await notificationService.sendNotification({
    recipient: normalizedContact,
    channel: resolvedType === 'EMAIL' ? 'EMAIL' : 'SMS',
    title: 'ReliefBridge Verification Code',
    message: `Your ReliefBridge verification code for ${purpose.replace(/_/g, ' ')} is ${otp}. It expires in ${env.otp.expiryMinutes} minutes.`,
    referenceId: record._id,
  });

  const isRealEmailSent =
    resolvedType === 'EMAIL' && notificationService.isEmailConfigured();
  const canExposeDevOtp =
    env.nodeEnv === 'test' ||
    (env.nodeEnv !== 'production' &&
      (purpose === 'admin_mfa' ||
        resolvedType === 'PHONE' ||
        (env.otp.exposeInDev && !isRealEmailSent)));

  return {
    otpId: record._id,
    contact: normalizedContact,
    contactType: resolvedType,
    purpose,
    expiresAt,
    ...(canExposeDevOtp ? { devOtp: otp } : {}),
  };
}

async function verifyOtp({ contact, contactType, purpose, otp }) {
  const resolvedType = contactType || inferContactType(contact);
  const normalizedContact = normalizeContact(contact, resolvedType);

  const record = await OTPVerification.findOne({
    contact: normalizedContact,
    purpose,
    invalidatedAt: null,
  }).sort({ createdAt: -1 });

  if (!record) {
    throw new ApiError(400, 'No active OTP found for this contact and purpose');
  }
  if (record.consumedAt) {
    throw new ApiError(400, 'This OTP has already been used');
  }
  if (record.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(400, 'OTP has expired. Please request a new code');
  }
  if (record.attempts >= record.maxAttempts) {
    throw new ApiError(429, 'Maximum OTP verification attempts exceeded. Request a new OTP');
  }

  const expectedHash = hashOtp(String(otp).trim(), normalizedContact, purpose);
  const isMatch = crypto.timingSafeEqual(
    Buffer.from(record.otpHash, 'utf8'),
    Buffer.from(expectedHash, 'utf8')
  );

  if (!isMatch) {
    record.attempts += 1;
    await record.save();
    const remaining = Math.max(0, record.maxAttempts - record.attempts);
    throw new ApiError(
      400,
      remaining > 0
        ? `Invalid OTP code. ${remaining} attempt(s) remaining.`
        : 'Invalid OTP code. Maximum attempts exceeded.'
    );
  }

  record.verifiedAt = new Date();
  await record.save();

  const verificationToken = jwt.sign(
    {
      otpId: record._id.toString(),
      contact: normalizedContact,
      contactType: resolvedType,
      purpose,
    },
    env.otpTokenSecret,
    { expiresIn: '15m' }
  );

  return {
    verified: true,
    contact: normalizedContact,
    contactType: resolvedType,
    purpose,
    verificationToken,
    expiresInSeconds: 900,
  };
}

async function consumeVerificationToken(token, expectedPurpose, { singleUse = true } = {}) {
  if (!token) {
    throw new ApiError(401, 'OTP verification token is required');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.otpTokenSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired OTP verification token');
  }

  if (payload.purpose !== expectedPurpose) {
    throw new ApiError(403, 'Verification token is not valid for this action');
  }

  const query = {
    _id: payload.otpId,
    contact: payload.contact,
    purpose: expectedPurpose,
    verifiedAt: { $ne: null },
    invalidatedAt: null,
  };

  if (singleUse) {
    query.consumedAt = null;
    const consumed = await OTPVerification.findOneAndUpdate(
      query,
      { $set: { consumedAt: new Date() } },
      { new: true }
    );
    if (!consumed) {
      throw new ApiError(401, 'Verification token has already been consumed or invalidated');
    }
    return {
      contact: consumed.contact,
      contactType: consumed.contactType,
      purpose: consumed.purpose,
      otpId: consumed._id,
    };
  }

  const record = await OTPVerification.findOne(query);
  if (!record) {
    throw new ApiError(401, 'Verification session not found or invalidated');
  }
  return {
    contact: record.contact,
    contactType: record.contactType,
    purpose: record.purpose,
    otpId: record._id,
  };
}

module.exports = {
  OTP_PURPOSES,
  normalizeContact,
  requestOtp,
  verifyOtp,
  consumeVerificationToken,
};
