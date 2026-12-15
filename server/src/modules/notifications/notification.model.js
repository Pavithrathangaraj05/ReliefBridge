const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: String, required: true, trim: true, index: true },
    channel: {
      type: String,
      enum: ['EMAIL', 'SMS', 'IN_APP'],
      default: 'EMAIL',
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    referenceCode: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED'],
      default: 'PENDING',
    },
    simulated: { type: Boolean, default: false },
    errorMessage: { type: String, default: '' },
    sentAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'notifications',
  }
);

notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
