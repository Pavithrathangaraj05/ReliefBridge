const express = require('express');
const submissionController = require('./submission.controller');
const submissionValidation = require('./submission.validation');
const validate = require('../../middleware/validation.middleware');
const { authenticateAdmin } = require('../../middleware/auth.middleware');
const { requireAdminRole } = require('../../middleware/admin.middleware');

const router = express.Router();

router.use(authenticateAdmin, requireAdminRole);

router.get('/', submissionController.listAdminSubmissions);
router.post(
  '/bulk-review',
  validate(submissionValidation.bulkReviewSchema),
  submissionController.bulkReviewSubmissions
);
router.get('/volunteers', submissionController.listVolunteers);
router.patch(
  '/volunteers/:id/assign',
  validate(submissionValidation.assignVolunteerSchema),
  submissionController.assignVolunteer
);
router.get('/:id', submissionController.getAdminSubmission);
router.patch(
  '/:id/review',
  validate(submissionValidation.reviewSubmissionSchema),
  submissionController.reviewSubmission
);
router.post(
  '/:id/merge',
  validate(submissionValidation.mergeSubmissionSchema),
  submissionController.mergeSubmission
);
router.patch('/:id/mark-outdated', submissionController.markOutdated);
router.patch('/:id/corrections/:correctionId', submissionController.resolveCorrection);

module.exports = router;
