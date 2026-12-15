const mongoose = require('mongoose');

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      default: [0, 0],
    },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['FLOOD', 'EARTHQUAKE', 'CYCLONE', 'LANDSLIDE', 'FIRE', 'DROUGHT', 'HEATWAVE', 'OTHER'],
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'MONITORING', 'RESOLVED', 'CLOSED', 'ARCHIVED'],
      default: 'DRAFT',
    },
    location: {
      address: { type: String, default: '' },
      district: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      coordinates: { type: geoPointSchema, default: () => ({ type: 'Point', coordinates: [0, 0] }) },
    },
    affectedAreas: [{ type: String, trim: true }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    publishedAt: { type: Date, default: null },
    isSimulated: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'incidents',
  }
);

incidentSchema.index({ 'location.coordinates': '2dsphere' });
incidentSchema.index({ status: 1, severity: 1, publishedAt: -1 });

module.exports = mongoose.model('Incident', incidentSchema);
