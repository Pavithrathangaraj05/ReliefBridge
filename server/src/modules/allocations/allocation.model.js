const mongoose = require('mongoose');

const allocationSchema = new mongoose.Schema(
  {
    allocationCode: {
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
    needId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Need',
      required: true,
      index: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: true,
      index: true,
    },
    allocatedQuantity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['PROPOSED', 'APPROVED', 'DISPATCHED', 'PARTIAL_DELIVERY', 'DELIVERED', 'CANCELLED'],
      default: 'PROPOSED',
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    approvedAt: { type: Date, default: null },
    destination: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    overrideReason: { type: String, default: '', trim: true },
  },
  {
    timestamps: true,
    collection: 'allocations',
  }
);

allocationSchema.index({ incidentId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Allocation', allocationSchema);
