const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        'INITIAL_VERIFICATION',
        'MANUAL_ADJUSTMENT',
        'RESERVE',
        'APPROVE_ALLOCATION',
        'RELEASE_RESERVATION',
        'CANCEL_ALLOCATION',
        'DISPATCH',
        'RECEIPT',
      ],
      required: true,
    },
    quantity: { type: Number, required: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    notes: { type: String, default: '' },
    actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const resourceSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true,
    },
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      default: null,
      index: true,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Provider',
      default: null,
    },
    providerName: { type: String, required: true, trim: true },
    providerContact: { type: String, required: true, trim: true },
    organization: { type: String, default: '', trim: true },
    transportAvailable: { type: Boolean, default: false },
    category: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    itemName: { type: String, required: true, trim: true },
    offeredQuantity: { type: Number, required: true, min: 0 },
    verifiedQuantity: { type: Number, required: true, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    allocatedQuantity: { type: Number, default: 0, min: 0 },
    dispatchedQuantity: { type: Number, default: 0, min: 0 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, required: true, trim: true },
    condition: { type: String, default: 'NEW', trim: true },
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
    availabilityStatus: {
      type: String,
      enum: ['AVAILABLE', 'PARTIAL', 'RESERVED', 'EXHAUSTED', 'EXPIRED'],
      default: 'AVAILABLE',
    },
    availabilityStart: { type: Date, default: null },
    availabilityEnd: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    verifiedAt: { type: Date, default: Date.now },
    stockMovements: [stockMovementSchema],
  },
  {
    timestamps: true,
    collection: 'resources',
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

resourceSchema.virtual('availableQuantity').get(function () {
  return Math.max(
    0,
    (this.verifiedQuantity || 0) - (this.reservedQuantity || 0) - (this.allocatedQuantity || 0)
  );
});

resourceSchema.index({ category: 1, availabilityStatus: 1, incidentId: 1 });
resourceSchema.index({ 'location.coordinates': '2dsphere' });
resourceSchema.index({ expiryDate: 1 });

module.exports = mongoose.model('Resource', resourceSchema);
