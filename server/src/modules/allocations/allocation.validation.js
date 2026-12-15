const { z } = require('zod');

const createAllocationSchema = z.object({
  needId: z.string().trim().min(12, 'Valid need ID is required'),
  resourceId: z.string().trim().min(12, 'Valid resource ID is required'),
  allocatedQuantity: z.number().positive('Allocated quantity must be greater than zero'),
  destination: z.string().trim().max(300).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  overrideReason: z.string().trim().max(500).optional().default(''),
  autoApprove: z.boolean().optional().default(false),
});

const cancelAllocationSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason is required').max(500),
});

module.exports = {
  createAllocationSchema,
  cancelAllocationSchema,
};
