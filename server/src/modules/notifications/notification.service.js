const nodemailer = require('nodemailer');
const Notification = require('./notification.model');
const env = require('../../config/env');

let cachedTransporter = null;

function isEmailConfigured() {
  return Boolean(env.email.host && env.email.user && env.email.password);
}

function getTransporter() {
  if (!isEmailConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.port === 465,
      auth: {
        user: env.email.user,
        pass: env.email.password,
      },
    });
  }
  return cachedTransporter;
}

async function sendNotification({
  recipient,
  channel = 'EMAIL',
  title,
  message,
  referenceId = null,
  referenceCode = '',
}) {
  if (!recipient) return null;

  const isEmailRecipient = String(recipient).includes('@');
  const transporter = channel === 'EMAIL' && isEmailRecipient ? getTransporter() : null;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: env.email.from,
        to: recipient,
        subject: title,
        text: message,
      });
      return Notification.create({
        recipient,
        channel,
        title,
        message,
        referenceId,
        referenceCode,
        status: 'SENT',
        simulated: false,
        sentAt: new Date(),
      });
    } catch (err) {
      return Notification.create({
        recipient,
        channel,
        title,
        message,
        referenceId,
        referenceCode,
        status: 'FAILED',
        simulated: false,
        errorMessage: err.message,
      });
    }
  }

  // Development/test adapter when SMTP or SMS gateway credentials are not configured
  if (env.nodeEnv === 'development') {
    console.info(`[Notification:${channel}:DEV_ADAPTER] To=${recipient} | ${title} | ${message}`);
  }

  return Notification.create({
    recipient,
    channel,
    title,
    message,
    referenceId,
    referenceCode,
    status: 'SENT',
    simulated: true,
    sentAt: new Date(),
  });
}

module.exports = { sendNotification, isEmailConfigured };
