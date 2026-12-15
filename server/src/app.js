const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { UPLOAD_DIR } = require('./config/storage');
const { sanitizeObject } = require('./utils/sanitize');
const requestIdMiddleware = require('./middleware/requestId.middleware');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');
const { authenticateAdmin } = require('./middleware/auth.middleware');
const { requireAdminRole } = require('./middleware/admin.middleware');
const ApiError = require('./utils/ApiError');

// Route imports
const authRoutes = require('./modules/auth/auth.routes');
const incidentRoutes = require('./modules/incidents/incident.routes');
const incidentAdminRoutes = require('./modules/incidents/incident.admin.routes');
const submissionRoutes = require('./modules/submissions/submission.routes');
const submissionAdminRoutes = require('./modules/submissions/submission.admin.routes');
const needAdminRoutes = require('./modules/needs/need.admin.routes');
const resourceAdminRoutes = require('./modules/resources/resource.admin.routes');
const matchingAdminRoutes = require('./modules/matching/matching.admin.routes');
const allocationAdminRoutes = require('./modules/allocations/allocation.admin.routes');
const deliveryAdminRoutes = require('./modules/deliveries/delivery.admin.routes');
const campaignRoutes = require('./modules/campaigns/campaign.routes');
const campaignAdminRoutes = require('./modules/campaigns/campaign.admin.routes');
const donationRoutes = require('./modules/donations/donation.routes');
const donationAdminRoutes = require('./modules/donations/donation.admin.routes');
const analyticsPublicRoutes = require('./modules/analytics/analytics.public.routes');
const analyticsAdminRoutes = require('./modules/analytics/analytics.admin.routes');
const auditAdminRoutes = require('./modules/audit/audit.routes');

const app = express();

app.use(requestIdMiddleware);
app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Sanitize req.body and req.query against MongoDB operator injection
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeObject(req.query);
  }
  next();
});

app.get('/api/v1/health', (_req, res) => {
  res.json({
    success: true,
    message: 'ReliefBridge API is running',
    data: { status: 'OK', timestamp: new Date().toISOString() },
  });
});

// Protected local evidence download endpoint for institutional administrators
app.get('/api/v1/evidence/:filename', authenticateAdmin, requireAdminRole, (req, res, next) => {
  const safeName = path.basename(req.params.filename);
  const fullPath = path.join(UPLOAD_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return next(new ApiError(404, 'Evidence file not found'));
  }
  return res.sendFile(fullPath);
});

// Public & shared API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/incidents', incidentRoutes);
app.use('/api/v1/submissions', submissionRoutes);
app.use('/api/v1/campaigns', campaignRoutes);
app.use('/api/v1/donations', donationRoutes);
app.use('/api/v1/public/dashboard', analyticsPublicRoutes);

// Admin protected API routes
app.use('/api/v1/admin/incidents', incidentAdminRoutes);
app.use('/api/v1/admin/submissions', submissionAdminRoutes);
app.use('/api/v1/admin/needs', needAdminRoutes);
app.use('/api/v1/admin/resources', resourceAdminRoutes);
app.use('/api/v1/admin/matching', matchingAdminRoutes);
app.use('/api/v1/admin/allocations', allocationAdminRoutes);
app.use('/api/v1/admin/deliveries', deliveryAdminRoutes);
app.use('/api/v1/admin/campaigns', campaignAdminRoutes);
app.use('/api/v1/admin/donations', donationAdminRoutes);
app.use('/api/v1/admin/audit-logs', auditAdminRoutes);
app.use('/api/v1/admin', analyticsAdminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
