const mongoose = require('mongoose');

const providerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    organization: { type: String, default: '', trim: true },
    contact: { type: String, required: true, trim: true, lowercase: true },
    contactType: { type: String, enum: ['EMAIL', 'PHONE'], required: true },
    organizationVerified: { type: Boolean, default: false },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    verifiedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'providers',
  }
);

providerSchema.index({ contact: 1 }, { unique: true });

module.exports = mongoose.model('Provider', providerSchema);
