const mongoose = require('mongoose');

const fundUsageSchema = new mongoose.Schema(
  {
    usageCode: {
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
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'WATER_PURCHASE',
        'FOOD_RATIONS',
        'MEDICAL_PROCUREMENT',
        'SHELTER_MATERIALS',
        'TRANSPORT_LOGISTICS',
        'CAMP_OPERATIONS',
        'OTHER',
      ],
      default: 'OTHER',
    },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR' },
    vendorOrPartner: { type: String, required: true, trim: true },
    voucherReference: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    disbursedAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    isSimulated: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: 'fundUsages',
  }
);

fundUsageSchema.index({ incidentId: 1, campaignId: 1, disbursedAt: -1 });

module.exports = mongoose.model('FundUsage', fundUsageSchema);
