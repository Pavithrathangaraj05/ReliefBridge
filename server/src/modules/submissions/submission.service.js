const Submission = require('./submission.model');
const Volunteer = require('./volunteer.model');
const Incident = require('../incidents/incident.model');
const Need = require('../needs/need.model');
const Resource = require('../resources/resource.model');
const Provider = require('../resources/provider.model');
const Allocation = require('../allocations/allocation.model');
const Delivery = require('../deliveries/delivery.model');
const auditService = require('../audit/audit.service');
const notificationService = require('../notifications/notification.service');
const generateReference = require('../../utils/generateReference');
const { parsePagination } = require('../../utils/pagination');
const { saveEvidenceFile } = require('../../config/storage');
const { runInTransaction } = require('../../config/db');
const ApiError = require('../../utils/ApiError');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function validateIncidentIfProvided(incidentId) {
  if (!incidentId) return null;
  const incident = await Incident.findById(incidentId);
  if (!incident || !['ACTIVE', 'MONITORING'].includes(incident.status)) {
    throw new ApiError(400, 'Selected incident is not active for public submissions');
  }
  return incident;
}

async function detectDuplicate({ incidentId, submissionType, category, title }) {
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const query = {
    submissionType,
    verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'VERIFIED'] },
    createdAt: { $gte: cutoff },
    'details.category': String(category || 'GENERAL').toUpperCase(),
    'details.title': new RegExp(`^${escapeRegex(title)}$`, 'i'),
  };
  if (incidentId) {
    query.incidentId = incidentId;
  }
  return Submission.findOne(query).sort({ createdAt: 1 }).lean();
}

function maskIdNumber(raw) {
  const cleaned = String(raw || '').replace(/\s+/g, '');
  if (cleaned.length <= 4) return cleaned;
  return `${'*'.repeat(Math.max(4, cleaned.length - 4))}${cleaned.slice(-4)}`;
}

async function createSubmission(submissionType, payload, verifiedContact, ipAddress = '') {
  await validateIncidentIfProvided(payload.incidentId);

  if (submissionType === 'VOLUNTEER' && verifiedContact.contactType !== 'PHONE') {
    throw new ApiError(
      400,
      'Volunteer registration requires phone number OTP verification via SMS/message'
    );
  }

  const normalizedCategory = String(
    payload.details?.category ||
      (submissionType === 'VOLUNTEER' ? 'VOLUNTEER' : 'GENERAL')
  ).toUpperCase();
  const title =
    payload.details?.title ||
    (submissionType === 'VOLUNTEER'
      ? `Volunteer (${payload.details?.affiliationType || 'ORG'}): ${payload.contributor.name}`
      : 'Relief Submission');

  const duplicate = await detectDuplicate({
    incidentId: payload.incidentId || null,
    submissionType,
    category: normalizedCategory,
    title,
  });

  const referenceCode = generateReference('RB');

  const sanitizedDetails = { ...payload.details };
  if (sanitizedDetails.idCardNumber) {
    sanitizedDetails.idCardNumberMasked = maskIdNumber(sanitizedDetails.idCardNumber);
    delete sanitizedDetails.idCardNumber;
  }

  const submission = await Submission.create({
    referenceCode,
    incidentId: payload.incidentId || null,
    submissionType,
    contributor: {
      name: payload.contributor.name,
      organization: payload.contributor.organization || '',
      contact: verifiedContact.contact,
      contactType: verifiedContact.contactType,
    },
    details: {
      ...sanitizedDetails,
      category: normalizedCategory,
      title,
      availabilityStart: payload.details?.availabilityStart
        ? new Date(payload.details.availabilityStart)
        : null,
      availabilityEnd: payload.details?.availabilityEnd
        ? new Date(payload.details.availabilityEnd)
        : null,
      expiryDate: payload.details?.expiryDate ? new Date(payload.details.expiryDate) : null,
    },
    location: payload.location || { address: '', coordinates: { type: 'Point', coordinates: [0, 0] } },
    verificationStatus: 'PENDING',
    isDuplicateFlagged: Boolean(duplicate),
    duplicateOf: duplicate ? duplicate._id : null,
    statusHistory: [
      {
        status: 'SUBMISSION_RECEIVED',
        note: 'Submission received and contact verified via OTP',
        actorType: 'PUBLIC',
      },
      {
        status: 'PENDING',
        note: duplicate
          ? `Flagged as potential duplicate of ${duplicate.referenceCode}`
          : 'Queued for institutional review',
        actorType: 'SYSTEM',
      },
    ],
  });

  await notificationService.sendNotification({
    recipient: verifiedContact.contact,
    channel: verifiedContact.contactType === 'EMAIL' ? 'EMAIL' : 'SMS',
    title: `ReliefBridge Submission Received (${referenceCode})`,
    message: `Thank you ${payload.contributor.name}. Your ${submissionType.toLowerCase().replace('_', ' ')} submission (${referenceCode}) has been received and queued for review.`,
    referenceId: submission._id,
    referenceCode,
  });

  await auditService.recordAudit({
    actorType: 'PUBLIC',
    action: 'SUBMISSION_CREATED',
    entityType: 'Submission',
    entityId: submission._id,
    after: {
      referenceCode,
      submissionType,
      isDuplicateFlagged: submission.isDuplicateFlagged,
    },
    ipAddress,
  });

  return submission;
}

async function uploadEvidence(submissionId, files) {
  if (!files || files.length === 0) {
    throw new ApiError(400, 'At least one evidence file is required');
  }
  const submission = await Submission.findById(submissionId);
  if (!submission) {
    throw new ApiError(404, 'Submission not found');
  }
  if (['REJECTED', 'OUTDATED'].includes(submission.verificationStatus)) {
    throw new ApiError(400, 'Cannot attach evidence to closed or rejected submissions');
  }

  const savedFiles = [];
  for (const file of files) {
    const meta = await saveEvidenceFile(file);
    savedFiles.push(meta);
    submission.evidence.push(meta);
  }
  await submission.save();

  return {
    submissionId: submission._id,
    referenceCode: submission.referenceCode,
    uploaded: savedFiles,
  };
}

async function trackSubmissionByReference(referenceCode, verifiedContact) {
  const code = String(referenceCode || '').trim().toUpperCase();
  const submission = await Submission.findOne({ referenceCode: code })
    .populate('incidentId', 'title incidentCode status')
    .lean();

  if (!submission) {
    throw new ApiError(404, 'Submission not found');
  }

  if (submission.contributor.contact !== verifiedContact.contact) {
    throw new ApiError(
      403,
      'Verified contact does not match the contributor on this submission'
    );
  }

  let linkedProgress = {
    need: null,
    resource: null,
    allocations: [],
    deliveries: [],
    volunteer: null,
  };

  if (submission.submissionType === 'NEED') {
    const need = await Need.findOne({ submissionId: submission._id }).lean();
    if (need) {
      const allocations = await Allocation.find({ needId: need._id }).lean();
      const allocIds = allocations.map((a) => a._id);
      const deliveries = allocIds.length
        ? await Delivery.find({ allocationId: { $in: allocIds } }).lean()
        : [];
      linkedProgress = { need, allocations, deliveries };
    }
  } else if (submission.submissionType === 'RESOURCE') {
    const resource = await Resource.findOne({ submissionId: submission._id }).lean();
    if (resource) {
      const allocations = await Allocation.find({ resourceId: resource._id }).lean();
      const allocIds = allocations.map((a) => a._id);
      const deliveries = allocIds.length
        ? await Delivery.find({ allocationId: { $in: allocIds } }).lean()
        : [];
      linkedProgress = { resource, allocations, deliveries };
    }
  } else if (submission.submissionType === 'VOLUNTEER') {
    const volunteer = await Volunteer.findOne({ submissionId: submission._id })
      .populate('assignedIncidentId', 'title incidentCode')
      .lean();
    linkedProgress = { volunteer };
  }

  const timeline = [
    { step: 'Submission received', completed: true, at: submission.createdAt },
    { step: 'Contact verified', completed: true, at: submission.createdAt },
    {
      step: 'Under review',
      completed: ['UNDER_REVIEW', 'NEEDS_CLARIFICATION', 'VERIFIED', 'REJECTED'].includes(
        submission.verificationStatus
      ),
      at: submission.reviewedAt,
    },
    {
      step:
        submission.verificationStatus === 'NEEDS_CLARIFICATION'
          ? 'More information required'
          : submission.verificationStatus === 'REJECTED'
          ? 'Rejected'
          : 'Verified',
      completed: ['NEEDS_CLARIFICATION', 'VERIFIED', 'REJECTED'].includes(
        submission.verificationStatus
      ),
      at: submission.reviewedAt,
      remarks: submission.verificationNotes,
    },
    {
      step: 'Allocated',
      completed: (linkedProgress.allocations || []).some((a) => a.status !== 'CANCELLED'),
      at: linkedProgress.allocations?.[0]?.approvedAt || null,
    },
    {
      step: 'Delivered',
      completed: (linkedProgress.deliveries || []).some((d) =>
        ['PARTIAL', 'RECEIVED'].includes(d.status)
      ),
      at: linkedProgress.deliveries?.[0]?.deliveryDate || null,
    },
  ];

  return {
    referenceCode: submission.referenceCode,
    submissionType: submission.submissionType,
    incident: submission.incidentId,
    details: {
      category: submission.details.category,
      title: submission.details.title,
      quantity: submission.details.quantity,
      unit: submission.details.unit,
      urgency: submission.details.urgency,
    },
    verificationStatus: submission.verificationStatus,
    verificationNotes: submission.verificationNotes,
    timeline,
    statusHistory: submission.statusHistory,
    linkedProgress,
    updatedAt: submission.updatedAt,
  };
}

async function submitCorrection(submissionId, payload) {
  const submission = await Submission.findById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');

  submission.corrections.push({
    reportedByContact: payload.reporterContact || '',
    reason: payload.reason,
    suggestedDetails: payload.suggestedDetails || '',
    status: 'OPEN',
  });
  await submission.save();

  return {
    submissionId: submission._id,
    referenceCode: submission.referenceCode,
    correctionCount: submission.corrections.length,
  };
}

async function listSubmissionsAdmin(query = {}) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.incidentId) filter.incidentId = query.incidentId;
  if (query.submissionType) filter.submissionType = String(query.submissionType).toUpperCase();
  if (query.verificationStatus) {
    filter.verificationStatus = String(query.verificationStatus).toUpperCase();
  }
  if (query.category) filter['details.category'] = String(query.category).toUpperCase();
  if (query.urgency) filter['details.urgency'] = String(query.urgency).toUpperCase();
  if (query.isDuplicateFlagged === 'true') filter.isDuplicateFlagged = true;
  if (query.hasCorrections === 'true') filter['corrections.0'] = { $exists: true };
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { referenceCode: rx },
      { 'contributor.name': rx },
      { 'contributor.organization': rx },
      { 'details.title': rx },
      { 'location.address': rx },
    ];
  }

  const [items, total] = await Promise.all([
    Submission.find(filter)
      .populate('incidentId', 'title incidentCode severity')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Submission.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function getSubmissionAdmin(id) {
  const submission = await Submission.findById(id)
    .populate('incidentId', 'title incidentCode status')
    .populate('duplicateOf', 'referenceCode details.title verificationStatus')
    .populate('reviewedBy', 'name email')
    .lean();

  if (!submission) throw new ApiError(404, 'Submission not found');
  return submission;
}

async function reviewSubmission(
  id,
  { decision, remarks = '', verifiedQuantity, verifyOrganization = false },
  adminId,
  ipAddress = '',
  requestId = ''
) {
  const result = await runInTransaction(async (session) => {
    const query = Submission.findById(id);
    if (session) query.session(session);
    const submission = await query;

    if (!submission) throw new ApiError(404, 'Submission not found');
    if (submission.verificationStatus === 'VERIFIED' && decision === 'VERIFIED') {
      throw new ApiError(400, 'Submission is already verified');
    }

    const before = {
      verificationStatus: submission.verificationStatus,
      verificationNotes: submission.verificationNotes,
    };

    submission.verificationStatus = decision;
    submission.verificationNotes = remarks;
    submission.reviewedBy = adminId;
    submission.reviewedAt = new Date();
    submission.statusHistory.push({
      status: decision,
      note: remarks || `Marked ${decision}`,
      actorType: 'ADMIN',
    });

    await submission.save(session ? { session } : undefined);

    let createdDomainRecord = null;

    if (decision === 'VERIFIED') {
      if (submission.submissionType === 'NEED') {
        const qty = verifiedQuantity || submission.details.quantity;
        const needDoc = {
          incidentId: submission.incidentId,
          submissionId: submission._id,
          category: submission.details.category,
          itemName: submission.details.title,
          requiredQuantity: qty,
          allocatedQuantity: 0,
          receivedQuantity: 0,
          unit: submission.details.unit || 'units',
          urgency: submission.details.urgency || 'MEDIUM',
          location: submission.location,
          status: 'OPEN',
          verifiedAt: new Date(),
        };
        if (session) {
          const [created] = await Need.create([needDoc], { session });
          createdDomainRecord = created;
        } else {
          createdDomainRecord = await Need.create(needDoc);
        }
      } else if (submission.submissionType === 'RESOURCE') {
        const qty = verifiedQuantity || submission.details.quantity;
        const providerUpdate = {
          name: submission.contributor.name,
          organization: submission.contributor.organization || '',
          contact: submission.contributor.contact,
          contactType: submission.contributor.contactType,
          ...(verifyOrganization
            ? { organizationVerified: true, verifiedBy: adminId, verifiedAt: new Date() }
            : {}),
        };
        const provider = await Provider.findOneAndUpdate(
          { contact: submission.contributor.contact },
          { $set: providerUpdate },
          { upsert: true, new: true, ...(session ? { session } : {}) }
        );

        const resourceDoc = {
          incidentId: submission.incidentId || null,
          submissionId: submission._id,
          providerId: provider._id,
          providerName: submission.contributor.name,
          providerContact: submission.contributor.contact,
          organization: submission.contributor.organization || '',
          transportAvailable: Boolean(submission.details.transportAvailable),
          category: submission.details.category,
          itemName: submission.details.title,
          offeredQuantity: submission.details.quantity,
          verifiedQuantity: qty,
          reservedQuantity: 0,
          allocatedQuantity: 0,
          dispatchedQuantity: 0,
          receivedQuantity: 0,
          unit: submission.details.unit || 'units',
          condition: submission.details.condition || 'NEW',
          location: submission.location,
          availabilityStatus: 'AVAILABLE',
          availabilityStart: submission.details.availabilityStart,
          availabilityEnd: submission.details.availabilityEnd,
          expiryDate: submission.details.expiryDate,
          verifiedAt: new Date(),
          stockMovements: [
            {
              type: 'INITIAL_VERIFICATION',
              quantity: qty,
              referenceId: submission._id,
              notes: `Verified from submission ${submission.referenceCode}`,
              actorId: adminId,
            },
          ],
        };
        if (session) {
          const [created] = await Resource.create([resourceDoc], { session });
          createdDomainRecord = created;
        } else {
          createdDomainRecord = await Resource.create(resourceDoc);
        }
      } else if (submission.submissionType === 'VOLUNTEER') {
        const volDoc = {
          submissionId: submission._id,
          incidentId: submission.incidentId || null,
          name: submission.contributor.name,
          contact: submission.contributor.contact,
          contactType: submission.contributor.contactType,
          affiliationType: submission.details.affiliationType || 'RELEVANT_ORG',
          organizationName: submission.contributor.organization || '',
          idCardType: submission.details.idCardType || '',
          idCardNumberMasked: submission.details.idCardNumberMasked || '',
          gpsEnabled: Boolean(submission.details.gpsEnabled),
          skills: submission.details.skills || [],
          preferredServiceArea: submission.details.preferredServiceArea || '',
          location: submission.location,
          status: 'AVAILABLE',
          verifiedAt: new Date(),
        };
        if (session) {
          const [created] = await Volunteer.create([volDoc], { session });
          createdDomainRecord = created;
        } else {
          createdDomainRecord = await Volunteer.create(volDoc);
        }
      }
    }

    await auditService.recordAudit(
      {
        actorId: adminId,
        actorType: 'ADMIN',
        action: `SUBMISSION_${decision}`,
        entityType: 'Submission',
        entityId: submission._id,
        before,
        after: {
          verificationStatus: submission.verificationStatus,
          verificationNotes: submission.verificationNotes,
          createdDomainRecordId: createdDomainRecord?._id || null,
        },
        reason: remarks,
        ipAddress,
        requestId,
      },
      session
    );

    return { submission, createdDomainRecord };
  });

  const statusMessages = {
    UNDER_REVIEW: 'is now under institutional review',
    NEEDS_CLARIFICATION: `requires additional details: ${remarks || 'Please check details.'}`,
    VERIFIED: 'has been verified and added to official relief coordination records',
    REJECTED: `was not approved (${remarks || 'Verification criteria not met'})`,
  };

  await notificationService.sendNotification({
    recipient: result.submission.contributor.contact,
    channel: result.submission.contributor.contactType === 'EMAIL' ? 'EMAIL' : 'SMS',
    title: `ReliefBridge Update: ${result.submission.referenceCode}`,
    message: `Your submission ${result.submission.referenceCode} ${statusMessages[decision] || decision}.`,
    referenceId: result.submission._id,
    referenceCode: result.submission.referenceCode,
  });

  return result;
}

async function bulkReviewSubmissions(
  { ids, decision, remarks },
  adminId,
  ipAddress = '',
  requestId = ''
) {
  const results = [];
  for (const id of ids) {
    const res = await reviewSubmission(id, { decision, remarks }, adminId, ipAddress, requestId);
    results.push(res.submission._id);
  }
  return { reviewedCount: results.length, ids: results };
}

async function mergeSubmission(id, { targetSubmissionId, remarks }, adminId, ipAddress = '', requestId = '') {
  if (id === targetSubmissionId) {
    throw new ApiError(400, 'Cannot merge a submission into itself');
  }
  const [source, target] = await Promise.all([
    Submission.findById(id),
    Submission.findById(targetSubmissionId),
  ]);
  if (!source || !target) throw new ApiError(404, 'Source or target submission not found');

  const before = { verificationStatus: source.verificationStatus, mergedInto: source.mergedInto };
  source.verificationStatus = 'OUTDATED';
  source.mergedInto = target._id;
  source.verificationNotes = `${remarks} (Merged into ${target.referenceCode})`;
  source.reviewedBy = adminId;
  source.reviewedAt = new Date();
  source.statusHistory.push({
    status: 'OUTDATED',
    note: source.verificationNotes,
    actorType: 'ADMIN',
  });
  await source.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'SUBMISSION_MERGED',
    entityType: 'Submission',
    entityId: source._id,
    before,
    after: { verificationStatus: source.verificationStatus, mergedInto: target._id },
    reason: remarks,
    ipAddress,
    requestId,
  });

  return source;
}

async function markOutdated(id, remarks, adminId, ipAddress = '', requestId = '') {
  const submission = await Submission.findById(id);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const before = { verificationStatus: submission.verificationStatus };
  submission.verificationStatus = 'OUTDATED';
  submission.verificationNotes = remarks || 'Marked outdated by administrator';
  submission.reviewedBy = adminId;
  submission.reviewedAt = new Date();
  submission.statusHistory.push({
    status: 'OUTDATED',
    note: submission.verificationNotes,
    actorType: 'ADMIN',
  });
  await submission.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'SUBMISSION_MARKED_OUTDATED',
    entityType: 'Submission',
    entityId: submission._id,
    before,
    after: { verificationStatus: 'OUTDATED' },
    reason: remarks,
    ipAddress,
    requestId,
  });
  return submission;
}

async function resolveCorrection(submissionId, correctionId, status, adminId, ipAddress = '') {
  const submission = await Submission.findById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const correction = submission.corrections.id(correctionId);
  if (!correction) throw new ApiError(404, 'Correction report not found');

  correction.status = status;
  await submission.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'CORRECTION_REVIEWED',
    entityType: 'Submission',
    entityId: submission._id,
    after: { correctionId, status },
    ipAddress,
  });

  return submission;
}

async function listVolunteersAdmin(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = String(query.status).toUpperCase();
  if (query.incidentId) filter.incidentId = query.incidentId;

  const [items, total] = await Promise.all([
    Volunteer.find(filter)
      .populate('incidentId', 'title incidentCode')
      .populate('assignedIncidentId', 'title incidentCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Volunteer.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

async function assignVolunteer(id, payload, adminId, ipAddress = '', requestId = '') {
  const volunteer = await Volunteer.findById(id);
  if (!volunteer) throw new ApiError(404, 'Volunteer not found');

  const before = volunteer.toObject();
  if (payload.incidentId !== undefined) volunteer.assignedIncidentId = payload.incidentId || null;
  if (payload.deliveryId !== undefined) volunteer.assignedDeliveryId = payload.deliveryId || null;
  if (payload.assignmentNotes !== undefined) volunteer.assignmentNotes = payload.assignmentNotes;
  volunteer.status = payload.status || (payload.incidentId || payload.deliveryId ? 'ASSIGNED' : volunteer.status);
  await volunteer.save();

  await auditService.recordAudit({
    actorId: adminId,
    actorType: 'ADMIN',
    action: 'VOLUNTEER_ASSIGNED',
    entityType: 'Volunteer',
    entityId: volunteer._id,
    before,
    after: volunteer.toObject(),
    ipAddress,
    requestId,
  });

  await notificationService.sendNotification({
    recipient: volunteer.contact,
    channel: volunteer.contactType === 'EMAIL' ? 'EMAIL' : 'SMS',
    title: 'ReliefBridge Volunteer Assignment Update',
    message: `Hello ${volunteer.name}, your volunteer status is now ${volunteer.status}. ${volunteer.assignmentNotes || ''}`,
    referenceId: volunteer._id,
  });

  return volunteer;
}

module.exports = {
  createSubmission,
  uploadEvidence,
  trackSubmissionByReference,
  submitCorrection,
  listSubmissionsAdmin,
  getSubmissionAdmin,
  reviewSubmission,
  bulkReviewSubmissions,
  mergeSubmission,
  markOutdated,
  resolveCorrection,
  listVolunteersAdmin,
  assignVolunteer,
};
