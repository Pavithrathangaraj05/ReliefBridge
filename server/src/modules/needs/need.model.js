const mongoose = require('mongoose');

const needSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      default: null,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    itemName: { type: String, required: true, trim: true },
    requiredQuantity: { type: Number, required: true, min: 1 },
    allocatedQuantity: { type: Number, default: 0, min: 0 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, required: true, trim: true },
    urgency: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
    },
    location: {
      address: { type: String, default: '' },
      coordinates: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number],
          default: [0, 0],
        },
      },
    },
    status: {
      type: String,
      enum: ['OPEN', 'PARTIAL', 'FULFILLED', 'CANCELLED'],
      default: 'OPEN',
    },
    verifiedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    collection: 'needs',
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

needSchema.virtual('outstandingQuantity').get(function () {
  return Math.max(0, (this.requiredQuantity || 0) - (this.receivedQuantity || 0));
});

needSchema.virtual('unallocatedQuantity').get(function () {
  return Math.max(0, (this.requiredQuantity || 0) - (this.allocatedQuantity || 0));
});

needSchema.index({ incidentId: 1, status: 1, category: 1 });
needSchema.index({ 'location.coordinates': '2dsphere' });

module.exports = mongoose.model('Need', needSchema);
