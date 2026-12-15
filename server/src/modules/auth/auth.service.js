const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('./admin.model');
const AdminSession = require('./adminSession.model');
const otpService = require('../otp/otp.service');
const auditService = require('../audit/audit.service');
const ApiError = require('../../utils/ApiError');
const env = require('../../config/env');

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function issueTokens(admin, sessionId) {
  const accessToken = jwt.sign(
    {
      sub: admin._id.toString(),
      email: admin.email,
      role: admin.role,
      sessionId: sessionId.toString(),
      type: 'admin_access',
    },
    env.jwtSecret,
    { expiresIn: '2h' }
  );

  const refreshToken = jwt.sign(
    {
      sub: admin._id.toString(),
      sessionId: sessionId.toString(),
      type: 'admin_refresh',
    },
    env.jwtRefreshSecret,
    { expiresIn: '7d' }
  );

  return { accessToken, refreshToken };
}

async function loginAdmin({ email, password, ipAddress = '' }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const admin = await Admin.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!admin || !admin.isActive) {
    throw new ApiError(401, 'Invalid institutional credentials');
  }

  const passwordValid = await bcrypt.compare(password, admin.passwordHash);
  if (!passwordValid) {
    await auditService.recordAudit({
      actorId: admin._id,
      actorType: 'ADMIN',
      action: 'ADMIN_LOGIN_FAILED',
      entityType: 'Admin',
      entityId: admin._id,
      reason: 'Incorrect password',
      ipAddress,
    });
    throw new ApiError(401, 'Invalid institutional credentials');
  }

  const otpResult = await otpService.requestOtp({
    contact: admin.email,
    contactType: 'EMAIL',
    purpose: 'admin_mfa',
    requestIp: ipAddress,
    skipCooldown: true,
  });

  const challengeToken = jwt.sign(
    {
      adminId: admin._id.toString(),
      email: admin.email,
      purpose: 'admin_mfa_challenge',
    },
    env.otpTokenSecret,
    { expiresIn: '10m' }
  );

  return {
    mfaRequired: true,
    email: admin.email,
    challengeToken,
    expiresAt: otpResult.expiresAt,
    ...(otpResult.devOtp ? { devOtp: otpResult.devOtp } : {}),
  };
}

async function verifyAdminOtp({ challengeToken, email, otp, ipAddress = '', userAgent = '' }) {
  let targetEmail = email ? String(email).trim().toLowerCase() : null;

  if (challengeToken) {
    try {
      const payload = jwt.verify(challengeToken, env.otpTokenSecret);
      if (payload.purpose !== 'admin_mfa_challenge') {
        throw new ApiError(401, 'Invalid MFA challenge token');
      }
      targetEmail = payload.email;
    } catch {
      throw new ApiError(401, 'Invalid or expired MFA challenge token');
    }
  }

  if (!targetEmail) {
    throw new ApiError(400, 'Admin email or challengeToken is required');
  }

  const admin = await Admin.findOne({ email: targetEmail });
  if (!admin || !admin.isActive) {
    throw new ApiError(401, 'Administrator account not active');
  }

  const otpResult = await otpService.verifyOtp({
    contact: targetEmail,
    contactType: 'EMAIL',
    purpose: 'admin_mfa',
    otp,
  });

  // Consume the OTP immediately so MFA code cannot be reused
  await otpService.consumeVerificationToken(otpResult.verificationToken, 'admin_mfa', {
    singleUse: true,
  });

  const session = new AdminSession({
    adminId: admin._id,
    refreshTokenHash: 'pending',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    ipAddress,
    userAgent,
  });

  const { accessToken, refreshToken } = issueTokens(admin, session._id);
  session.refreshTokenHash = hashRefreshToken(refreshToken);
  await session.save();

  admin.lastLoginAt = new Date();
  await admin.save();

  await auditService.recordAudit({
    actorId: admin._id,
    actorType: 'ADMIN',
    action: 'ADMIN_LOGIN_SUCCESS',
    entityType: 'AdminSession',
    entityId: session._id,
    ipAddress,
  });

  return {
    accessToken,
    refreshToken,
    admin: {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      institutionName: admin.institutionName,
      lastLoginAt: admin.lastLoginAt,
    },
  };
}

async function refreshAdminSession({ refreshToken }) {
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token is required');
  }

  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  if (payload.type !== 'admin_refresh') {
    throw new ApiError(401, 'Invalid refresh token type');
  }

  const session = await AdminSession.findOne({
    _id: payload.sessionId,
    adminId: payload.sub,
    revokedAt: null,
  });

  if (!session || session.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(401, 'Session has expired or been revoked');
  }

  const tokenHash = hashRefreshToken(refreshToken);
  if (session.refreshTokenHash !== tokenHash) {
    session.revokedAt = new Date();
    await session.save();
    throw new ApiError(401, 'Refresh token mismatch; session revoked');
  }

  const admin = await Admin.findById(session.adminId);
  if (!admin || !admin.isActive) {
    throw new ApiError(401, 'Administrator account not active');
  }

  const tokens = issueTokens(admin, session._id);
  session.refreshTokenHash = hashRefreshToken(tokens.refreshToken);
  await session.save();

  return tokens;
}

async function logoutAdmin({ sessionId, adminId, ipAddress = '' }) {
  if (sessionId) {
    await AdminSession.updateOne(
      { _id: sessionId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
  if (adminId) {
    await auditService.recordAudit({
      actorId: adminId,
      actorType: 'ADMIN',
      action: 'ADMIN_LOGOUT',
      entityType: 'AdminSession',
      entityId: sessionId || null,
      ipAddress,
    });
  }
  return { loggedOut: true };
}

async function getAdminProfile(adminId) {
  const admin = await Admin.findById(adminId).lean();
  if (!admin) {
    throw new ApiError(404, 'Administrator not found');
  }
  return {
    id: admin._id,
    name: admin.name,
    email: admin.email,
    role: admin.role,
    institutionName: admin.institutionName,
    mfaEnabled: admin.mfaEnabled,
    lastLoginAt: admin.lastLoginAt,
    createdAt: admin.createdAt,
  };
}

module.exports = {
  loginAdmin,
  verifyAdminOtp,
  refreshAdminSession,
  logoutAdmin,
  getAdminProfile,
};
