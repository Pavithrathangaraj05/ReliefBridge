const express = require('express');
const submissionController = require('./submission.controller');
const submissionValidation = require('./submission.validation');
const validate = require('../../middleware/validation.middleware');
const { requireOtpVerification } = require('../../middleware/otpToken.middleware');
const { submissionLimiter } = require('../../middleware/rateLimit.middleware');
const { uploadMiddleware } = require('../../config/storage');

const router = express.Router();

router.post(
  '/needs',
  submissionLimiter,
  requireOtpVerification('need_submission'),
  validate(submissionValidation.createNeedSubmissionSchema),
  submissionController.createNeedSubmission
);

router.post(
  '/resources',
  submissionLimiter,
  requireOtpVerification('resource_submission'),
  validate(submissionValidation.createResourceSubmissionSchema),
  submissionController.createResourceSubmission
);

router.post(
  '/ground-reports',
  submissionLimiter,
  requireOtpVerification('ground_report'),
  validate(submissionValidation.createGroundReportSchema),
  submissionController.createGroundReportSubmission
);

router.post(
  '/volunteers',
  submissionLimiter,
  requireOtpVerification('volunteer_registration'),
  validate(submissionValidation.createVolunteerSchema),
  submissionController.createVolunteerSubmission
);

router.post(
  '/:id/evidence',
  submissionLimiter,
  uploadMiddleware.array('files', 5),
  submissionController.uploadEvidence
);

router.get(
  '/track/:reference',
  requireOtpVerification('submission_tracking', { singleUse: false }),
  submissionController.trackSubmission
);

router.post(
  '/:id/corrections',
  submissionLimiter,
  validate(submissionValidation.correctionReportSchema),
  submissionController.reportCorrection
);

module.exports = router;
