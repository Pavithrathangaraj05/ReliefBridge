const { z } = require('zod');

const createCampaignSchema = z.object({
  incidentId: z.string().trim().min(12, 'Valid incident ID is required'),
  title: z.string().trim().min(5).max(180),
  description: z.string().trim().min(10).max(3000),
  targetAmount: z.number().positive('Target amount must be positive'),
  status: z.enum(['DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED']).optional().default('ACTIVE'),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
  isSimulated: z.boolean().optional().default(true),
});

const updateCampaignSchema = createCampaignSchema.partial();

module.exports = {
  createCampaignSchema,
  updateCampaignSchema,
};
