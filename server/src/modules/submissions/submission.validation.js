const { z } = require('zod');

const locationSchema = z
  .object({
    address: z.string().trim().min(3, 'Location address is required').max(300),
    coordinates: z
      .object({
        type: z.literal('Point').optional().default('Point'),
        coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
      })
      .optional(),
  });

const contributorSchema = z.object({
  name: z.string().trim().min(2, 'Contributor name is required').max(120),
  organization: z.string().trim().max(150).optional().default(''),
});

const createNeedSubmissionSchema = z.object({
  incidentId: z.string().trim().min(12, 'Valid incident ID is required'),
  contributor: contributorSchema,
  details: z.object({
    category: z.string().trim().min(2, 'Category is required').max(60),
    title: z.string().trim().min(2, 'Item name is required').max(150),
    description: z.string().trim().max(2000).optional().default(''),
    quantity: z.number().positive('Quantity must be greater than zero'),
    unit: z.string().trim().min(1, 'Unit is required').max(40),
    urgency: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  }),
  location: locationSchema,
  otpToken: z.string().optional(),
});

const createResourceSubmissionSchema = z.object({
  incidentId: z.string().trim().optional().nullable(),
  contributor: contributorSchema,
  details: z.object({
    category: z.string().trim().min(2, 'Category is required').max(60),
    title: z.string().trim().min(2, 'Resource item name is required').max(150),
    description: z.string().trim().max(2000).optional().default(''),
    quantity: z.number().positive('Quantity must be greater than zero'),
    unit: z.string().trim().min(1, 'Unit is required').max(40),
    condition: z.string().trim().max(60).optional().default('NEW'),
    transportAvailable: z.boolean().optional().default(false),
    availabilityStart: z.string().optional().nullable(),
    availabilityEnd: z.string().optional().nullable(),
    expiryDate: z.string().optional().nullable(),
  }),
  location: locationSchema,
  otpToken: z.string().optional(),
});

const createGroundReportSchema = z.object({
  incidentId: z.string().trim().min(12, 'Valid incident ID is required'),
  contributor: contributorSchema,
  details: z.object({
    category: z.string().trim().optional().default('GROUND_CONDITION'),
    title: z.string().trim().min(4, 'Report title is required').max(180),
    description: z.string().trim().min(10, 'Description is required').max(3000),
    urgency: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  }),
  location: locationSchema,
  otpToken: z.string().optional(),
});

const createVolunteerSchema = z.object({
  incidentId: z.string().trim().optional().nullable(),
  contributor: z.object({
    name: z.string().trim().min(2, 'Contributor name is required').max(120),
    organization: z.string().trim().max(150).optional().default(''),
  }),
  details: z.object({
    affiliationType: z
      .enum([
        'INDEPENDENT',
        'GOVT_EMPLOYEE',
        'NCC',
        'NSS',
        'RED_CROSS',
        'RELEVANT_ORG',
      ])
      .optional()
      .default('INDEPENDENT'),
    idCardType: z.enum([
      'AADHAAR',
      'VOTER_ID',
      'DRIVING_LICENSE',
      'PASSPORT',
      'GOVT_ID',
      'ORG_ID',
    ]),
    idCardNumber: z.string().trim().min(4, 'Government / Org ID reference is required').max(40),
    gpsEnabled: z.boolean().refine((val) => val === true, {
      message: 'GPS location must be enabled for volunteer registration',
    }),
    skills: z.array(z.string().trim().min(1)).min(1, 'Select at least one skill'),
    description: z.string().trim().max(1000).optional().default(''),
    preferredServiceArea: z.string().trim().min(2, 'Preferred service area is required').max(200),
    availabilityStart: z.string().optional().nullable(),
    availabilityEnd: z.string().optional().nullable(),
  }),
  location: locationSchema,
  otpToken: z.string().optional(),
});

const reviewSubmissionSchema = z.object({
  decision: z.enum(['UNDER_REVIEW', 'NEEDS_CLARIFICATION', 'VERIFIED', 'REJECTED']),
  remarks: z.string().trim().max(1000).optional().default(''),
  verifiedQuantity: z.number().positive().optional(),
  verifyOrganization: z.boolean().optional().default(false),
});

const bulkReviewSchema = z.object({
  ids: z.array(z.string().min(12)).min(1).max(50),
  decision: z.enum(['UNDER_REVIEW', 'NEEDS_CLARIFICATION', 'VERIFIED', 'REJECTED']),
  remarks: z.string().trim().max(1000).optional().default(''),
});

const mergeSubmissionSchema = z.object({
  targetSubmissionId: z.string().trim().min(12, 'Target submission ID is required'),
  remarks: z.string().trim().max(500).optional().default('Merged as duplicate'),
});

const correctionReportSchema = z.object({
  reason: z.string().trim().min(5, 'Correction reason is required').max(1000),
  suggestedDetails: z.string().trim().max(1000).optional().default(''),
  reporterContact: z.string().trim().max(120).optional().default(''),
});

const assignVolunteerSchema = z.object({
  incidentId: z.string().trim().optional().nullable(),
  deliveryId: z.string().trim().optional().nullable(),
  assignmentNotes: z.string().trim().max(500).optional().default(''),
  status: z.enum(['AVAILABLE', 'ASSIGNED', 'INACTIVE']).optional(),
});

module.exports = {
  createNeedSubmissionSchema,
  createResourceSubmissionSchema,
  createGroundReportSchema,
  createVolunteerSchema,
  reviewSubmissionSchema,
  bulkReviewSchema,
  mergeSubmissionSchema,
  correctionReportSchema,
  assignVolunteerSchema,
};
