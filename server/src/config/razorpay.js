const crypto = require('crypto');
const Razorpay = require('razorpay');
const env = require('./env');

const DEV_TEST_KEY_ID = 'rzp_test_reliefbridge_sim';
const DEV_TEST_KEY_SECRET = 'dev_razorpay_test_secret_only';
const DEV_TEST_WEBHOOK_SECRET = 'dev_razorpay_webhook_secret_only';

function isConfigured() {
  return Boolean(env.razorpay.keyId && env.razorpay.keySecret);
}

function getClient() {
  if (isConfigured()) {
    return {
      isSimulatedAdapter: false,
      keyId: env.razorpay.keyId,
      keySecret: env.razorpay.keySecret,
      webhookSecret: env.razorpay.webhookSecret || env.razorpay.keySecret,
      instance: new Razorpay({
        key_id: env.razorpay.keyId,
        key_secret: env.razorpay.keySecret,
      }),
    };
  }

  return {
    isSimulatedAdapter: true,
    keyId: DEV_TEST_KEY_ID,
    keySecret: DEV_TEST_KEY_SECRET,
    webhookSecret: env.razorpay.webhookSecret || DEV_TEST_WEBHOOK_SECRET,
    instance: {
      orders: {
        create: async ({ amount, currency, receipt, notes }) => ({
          id: `order_sim_${crypto.randomBytes(8).toString('hex')}`,
          entity: 'order',
          amount,
          amount_paid: 0,
          amount_due: amount,
          currency: currency || 'INR',
          receipt,
          status: 'created',
          notes: notes || {},
          created_at: Math.floor(Date.now() / 1000),
          simulated: true,
        }),
      },
      payments: {
        refund: async (paymentId, { amount, notes }) => ({
          id: `rfnd_sim_${crypto.randomBytes(8).toString('hex')}`,
          entity: 'refund',
          payment_id: paymentId,
          amount,
          status: 'processed',
          notes: notes || {},
          simulated: true,
        }),
      },
    },
  };
}

function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) return false;
  const { keySecret } = getClient();
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const sigBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

function verifyWebhookSignature(rawBody, signature) {
  if (!rawBody || !signature) return false;
  const { webhookSecret } = getClient();
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const sigBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

module.exports = {
  isConfigured,
  getClient,
  verifyPaymentSignature,
  verifyWebhookSignature,
  DEV_TEST_KEY_ID,
};
