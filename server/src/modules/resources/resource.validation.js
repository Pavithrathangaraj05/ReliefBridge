const { z } = require('zod');

const createResourceSchema = z.object({
  incidentId: z.string().trim().optional().nullable(),
  providerName: z.string().trim().min(2).max(120),
  providerContact: z.string().trim().min(5).max(120),
  organization: z.string().trim().max(150).optional().default(''),
  transportAvailable: z.boolean().optional().default(false),
  category: z.string().trim().min(2).max(60),
  itemName: z.string().trim().min(2).max(120),
  verifiedQuantity: z.number().positive('Quantity must be greater than zero'),
  unit: z.string().trim().min(1).max(40),
  condition: z.string().trim().max(60).optional().default('NEW'),
  location: z
    .object({
      address: z.string().trim().max(300).optional().default(''),
      coordinates: z
        .object({
          type: z.literal('Point').optional().default('Point'),
          coordinates: z.tuple([z.number(), z.number()]).optional(),
        })
        .optional(),
    })
    .optional(),
  expiryDate: z.string().datetime().optional().nullable(),
});

const updateResourceSchema = createResourceSchema.partial();

const adjustStockSchema = z.object({
  delta: z.number().refine((v) => v !== 0, 'Adjustment delta cannot be zero'),
  reason: z.string().trim().min(3, 'Reason for stock adjustment is required').max(500),
});

module.exports = {
  createResourceSchema,
  updateResourceSchema,
  adjustStockSchema,
};
