const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const submissionService = require('./submission.service');

const createNeedSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.createSubmission(
    'NEED',
    req.body,
    req.verifiedContact,
    req.ip
  );
  return sendSuccess(res, 201, 'Need submission created successfully', submission);
});

const createResourceSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.createSubmission(
    'RESOURCE',
    req.body,
    req.verifiedContact,
    req.ip
  );
  return sendSuccess(res, 201, 'Resource offer submitted successfully', submission);
});

const createGroundReportSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.createSubmission(
    'GROUND_REPORT',
    req.body,
    req.verifiedContact,
    req.ip
  );
  return sendSuccess(res, 201, 'Ground report submitted successfully', submission);
});

const createVolunteerSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.createSubmission(
    'VOLUNTEER',
    req.body,
    req.verifiedContact,
    req.ip
  );
  return sendSuccess(res, 201, 'Volunteer registration submitted successfully', submission);
});

const uploadEvidence = asyncHandler(async (req, res) => {
  const result = await submissionService.uploadEvidence(req.params.id, req.files);
  return sendSuccess(res, 201, 'Evidence uploaded successfully', result);
});

const trackSubmission = asyncHandler(async (req, res) => {
  const result = await submissionService.trackSubmissionByReference(
    req.params.reference,
    req.verifiedContact
  );
  return sendSuccess(res, 200, 'Submission tracking retrieved', result);
});

const reportCorrection = asyncHandler(async (req, res) => {
  const result = await submissionService.submitCorrection(req.params.id, req.body);
  return sendSuccess(res, 201, 'Correction report submitted', result);
});

const listAdminSubmissions = asyncHandler(async (req, res) => {
  const { items, meta } = await submissionService.listSubmissionsAdmin(req.query);
  return sendSuccess(res, 200, 'Submissions retrieved successfully', items, meta);
});

const getAdminSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.getSubmissionAdmin(req.params.id);
  return sendSuccess(res, 200, 'Submission details retrieved', submission);
});

const reviewSubmission = asyncHandler(async (req, res) => {
  const result = await submissionService.reviewSubmission(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Submission reviewed successfully', result);
});

const bulkReviewSubmissions = asyncHandler(async (req, res) => {
  const result = await submissionService.bulkReviewSubmissions(
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Bulk review completed', result);
});

const mergeSubmission = asyncHandler(async (req, res) => {
  const result = await submissionService.mergeSubmission(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Duplicate submission merged', result);
});

const markOutdated = asyncHandler(async (req, res) => {
  const result = await submissionService.markOutdated(
    req.params.id,
    req.body?.remarks,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Submission marked outdated', result);
});

const resolveCorrection = asyncHandler(async (req, res) => {
  const result = await submissionService.resolveCorrection(
    req.params.id,
    req.params.correctionId,
    req.body?.status || 'REVIEWED',
    req.admin.id,
    req.ip
  );
  return sendSuccess(res, 200, 'Correction status updated', result);
});

const listVolunteers = asyncHandler(async (req, res) => {
  const { items, meta } = await submissionService.listVolunteersAdmin(req.query);
  return sendSuccess(res, 200, 'Volunteers retrieved successfully', items, meta);
});

const assignVolunteer = asyncHandler(async (req, res) => {
  const volunteer = await submissionService.assignVolunteer(
    req.params.id,
    req.body,
    req.admin.id,
    req.ip,
    req.requestId
  );
  return sendSuccess(res, 200, 'Volunteer assignment updated', volunteer);
});

module.exports = {
  createNeedSubmission,
  createResourceSubmission,
  createGroundReportSubmission,
  createVolunteerSubmission,
  uploadEvidence,
  trackSubmission,
  reportCorrection,
  listAdminSubmissions,
  getAdminSubmission,
  reviewSubmission,
  bulkReviewSubmissions,
  mergeSubmission,
  markOutdated,
  resolveCorrection,
  listVolunteers,
  assignVolunteer,
};
