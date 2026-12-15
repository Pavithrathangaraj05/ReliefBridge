const mongoose = require('mongoose');

const evidenceSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    fileType: { type: String, required: true },
    originalName: { type: String, default: '' },
    size: { type: Number, default: 0 },
    storageProvider: { type: String, default: 'local' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const correctionSchema = new mongoose.Schema(
  {
    reportedByContact: { type: String, default: '' },
    reason: { type: String, required: true, trim: true },
    suggestedDetails: { type: String, default: '' },
    status: {
      type: String,
      enum: ['OPEN', 'REVIEWED', 'DISMISSED'],
      default: 'OPEN',
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const submissionSchema = new mongoose.Schema(
  {
    referenceCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true,
    },
    submissionType: {
      type: String,
      enum: ['NEED', 'RESOURCE', 'GROUND_REPORT', 'VOLUNTEER'],
      required: true,
      index: true,
    },
    contributor: {
      name: { type: String, required: true, trim: true },
      contact: { type: String, required: true, trim: true, lowercase: true },
      contactType: { type: String, enum: ['EMAIL', 'PHONE'], required: true },
      organization: { type: String, default: '', trim: true },
    },
    details: {
      category: { type: String, default: 'GENERAL', trim: true, uppercase: true },
      title: { type: String, required: true, trim: true },
      description: { type: String, default: '', trim: true },
      quantity: { type: Number, default: 0, min: 0 },
      unit: { type: String, default: 'units', trim: true },
      urgency: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
        default: 'MEDIUM',
      },
      condition: { type: String, default: 'NEW', trim: true },
      transportAvailable: { type: Boolean, default: false },
      availabilityStart: { type: Date, default: null },
      availabilityEnd: { type: Date, default: null },
      expiryDate: { type: Date, default: null },
      skills: [{ type: String, trim: true }],
      preferredServiceArea: { type: String, default: '', trim: true },
      affiliationType: {
        type: String,
        enum: ['INDEPENDENT', 'GOVT_EMPLOYEE', 'NCC', 'NSS', 'RED_CROSS', 'RELEVANT_ORG', ''],
        default: 'INDEPENDENT',
      },
      idCardType: {
        type: String,
        enum: ['AADHAAR', 'VOTER_ID', 'DRIVING_LICENSE', 'PASSPORT', 'GOVT_ID', 'ORG_ID', ''],
        default: '',
      },
      idCardNumberMasked: { type: String, default: '', trim: true },
      gpsEnabled: { type: Boolean, default: false },
    },
    location: {
      address: { type: String, default: '', trim: true },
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
    evidence: [evidenceSchema],
    verificationStatus: {
      type: String,
      enum: [
        'PENDING',
        'UNDER_REVIEW',
        'NEEDS_CLARIFICATION',
        'VERIFIED',
        'REJECTED',
        'OUTDATED',
      ],
      default: 'PENDING',
      index: true,
    },
    verificationNotes: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    reviewedAt: { type: Date, default: null },
    isDuplicateFlagged: { type: Boolean, default: false },
    duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', default: null },
    mergedInto: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', default: null },
    corrections: [correctionSchema],
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        actorType: { type: String, default: 'SYSTEM' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    collection: 'submissions',
  }
);

submissionSchema.index({ incidentId: 1, submissionType: 1, verificationStatus: 1 });
submissionSchema.index({ 'contributor.contact': 1 });
submissionSchema.index({ 'location.coordinates': '2dsphere' });

module.exports = mongoose.model('Submission', submissionSchema);
