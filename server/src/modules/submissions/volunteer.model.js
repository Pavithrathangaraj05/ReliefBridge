const mongoose = require('mongoose');

const volunteerSchema = new mongoose.Schema(
  {
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      required: true,
      index: true,
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    contact: { type: String, required: true, trim: true, lowercase: true },
    contactType: { type: String, enum: ['EMAIL', 'PHONE'], required: true },
    affiliationType: {
      type: String,
      enum: ['INDEPENDENT', 'GOVT_EMPLOYEE', 'NCC', 'NSS', 'RED_CROSS', 'RELEVANT_ORG'],
      default: 'INDEPENDENT',
    },
    organizationName: { type: String, default: '', trim: true },
    idCardType: { type: String, default: '', trim: true },
    idCardNumberMasked: { type: String, default: '', trim: true },
    gpsEnabled: { type: Boolean, default: false },
    skills: [{ type: String, trim: true }],
    availability: { type: String, default: 'FLEXIBLE' },
    preferredServiceArea: { type: String, default: '' },
    location: {
      address: { type: String, default: '' },
      coordinates: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] },
      },
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'ASSIGNED', 'INACTIVE'],
      default: 'AVAILABLE',
    },
    assignedIncidentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
    assignedDeliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery', default: null },
    assignmentNotes: { type: String, default: '' },
    verifiedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    collection: 'volunteers',
  }
);

module.exports = mongoose.model('Volunteer', volunteerSchema);
