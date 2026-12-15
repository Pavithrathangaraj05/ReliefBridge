const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema(
  {
    deliveryCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    allocationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Allocation',
      required: true,
      index: true,
    },
    volunteerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Volunteer',
      default: null,
    },
    dispatchedQuantity: { type: Number, default: 0, min: 0 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    dispatchDate: { type: Date, default: null },
    deliveryDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['PENDING', 'IN_TRANSIT', 'PARTIAL', 'RECEIVED', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    dispatchEvidence: [{ type: String }],
    receiptEvidence: [{ type: String }],
    confirmedBy: { type: String, default: '', trim: true },
    confirmationMethod: { type: String, default: '', trim: true },
    remarks: { type: String, default: '', trim: true },
  },
  {
    timestamps: true,
    collection: 'deliveries',
  }
);

module.exports = mongoose.model('Delivery', deliverySchema);
