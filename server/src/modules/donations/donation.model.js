const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema(
  {
    donationReference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      index: true,
    },
    donor: {
      name: { type: String, required: true, trim: true },
      contact: { type: String, required: true, trim: true, lowercase: true },
      contactType: { type: String, enum: ['EMAIL', 'PHONE'], required: true },
    },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR' },
    gateway: { type: String, default: 'RAZORPAY' },
    gatewayOrderId: { type: String, required: true, index: true },
    gatewayPaymentId: { type: String, default: '', index: true },
    paymentStatus: {
      type: String,
      enum: [
        'PENDING',
        'AUTHORIZED',
        'CAPTURED',
        'FAILED',
        'CANCELLED',
        'REFUND_PENDING',
        'REFUNDED',
        'PARTIALLY_REFUNDED',
      ],
      default: 'PENDING',
      index: true,
    },
    receiptNumber: { type: String, default: '' },
    capturedAt: { type: Date, default: null },
    refundedAmount: { type: Number, default: 0, min: 0 },
    refundReason: { type: String, default: '' },
    isSimulatedTestMode: { type: Boolean, default: true },
    webhookEventsProcessed: [{ type: String }],
  },
  {
    timestamps: true,
    collection: 'donations',
  }
);

module.exports = mongoose.model('Donation', donationSchema);
