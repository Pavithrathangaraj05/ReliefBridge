const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['ADMIN'],
      default: 'ADMIN',
    },
    institutionName: {
      type: String,
      default: 'District Relief Coordination Office (Demo Institution)',
    },
    isActive: { type: Boolean, default: true },
    mfaEnabled: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'admins',
  }
);

module.exports = mongoose.model('Admin', adminSchema);
