const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isTest = (process.env.NODE_ENV || 'development') === 'test';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/reliefbridge',

  jwtSecret: process.env.JWT_SECRET || 'dev-reliefbridge-jwt-secret-change-in-prod-32chars',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev-reliefbridge-refresh-secret-change-in-prod-32chars',
  otpTokenSecret:
    process.env.OTP_TOKEN_SECRET || 'dev-reliefbridge-otp-secret-change-in-prod-32chars',

  adminEmail: process.env.ADMIN_EMAIL || 'admin@reliefbridge.demo.org',
  adminPassword: process.env.ADMIN_PASSWORD || 'ReliefAdmin@2026!',

  email: {
    host: isTest ? '' : process.env.EMAIL_HOST || '',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    user: isTest ? '' : process.env.EMAIL_USER || '',
    password: isTest ? '' : process.env.EMAIL_PASSWORD || '',
    from: process.env.EMAIL_FROM || 'noreply@reliefbridge.demo.org',
  },

  razorpay: {
    keyId: isTest ? '' : process.env.RAZORPAY_KEY_ID || '',
    keySecret: isTest ? '' : process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: isTest ? '' : process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },

  cloudinary: {
    cloudName: isTest ? '' : process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: isTest ? '' : process.env.CLOUDINARY_API_KEY || '',
    apiSecret: isTest ? '' : process.env.CLOUDINARY_API_SECRET || '',
  },

  otp: {
    expiryMinutes: parseInt(process.env.OTP_EXPIRY_MINUTES || '5', 10),
    maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS || '5', 10),
    resendCooldownSeconds: parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || '30', 10),
    exposeInDev: isTest ? true : process.env.DEV_EXPOSE_OTP === 'true',
  },
};

module.exports = env;
