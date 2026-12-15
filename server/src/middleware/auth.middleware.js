const jwt = require('jsonwebtoken');
const Admin = require('../modules/auth/admin.model');
const AdminSession = require('../modules/auth/adminSession.model');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

async function authenticateAdmin(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const token = authHeader.slice(7).trim();
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(new ApiError(401, 'Invalid or expired authentication token'));
    }

    if (payload.type !== 'admin_access' || !payload.sessionId) {
      return next(new ApiError(401, 'Invalid token type'));
    }

    const [session, admin] = await Promise.all([
      AdminSession.findOne({
        _id: payload.sessionId,
        adminId: payload.sub,
        revokedAt: null,
      }).lean(),
      Admin.findById(payload.sub).lean(),
    ]);

    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
      return next(new ApiError(401, 'Session expired or revoked'));
    }

    if (!admin || !admin.isActive) {
      return next(new ApiError(401, 'Administrator account inactive or not found'));
    }

    req.admin = {
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      institutionName: admin.institutionName,
    };
    req.adminSessionId = session._id;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticateAdmin };
