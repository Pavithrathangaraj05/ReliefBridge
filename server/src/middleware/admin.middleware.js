const ApiError = require('../utils/ApiError');

function requireAdminRole(req, _res, next) {
  if (!req.admin || req.admin.role !== 'ADMIN') {
    return next(new ApiError(403, 'Institutional administrator permission required'));
  }
  next();
}

module.exports = { requireAdminRole };
