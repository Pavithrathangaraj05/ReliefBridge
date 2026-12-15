const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    targetAmount: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED'],
      default: 'DRAFT',
      index: true,
    },
    startsAt: { type: Date, default: Date.now },
    endsAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    isSimulated: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: 'campaigns',
  }
);

module.exports = mongoose.model('Campaign', campaignSchema);
