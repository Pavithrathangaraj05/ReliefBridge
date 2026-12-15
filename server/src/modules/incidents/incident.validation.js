const { z } = require('zod');

const coordinatesSchema = z
  .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
  .optional();

const createIncidentSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(180),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
  category: z.enum([
    'FLOOD',
    'EARTHQUAKE',
    'CYCLONE',
    'LANDSLIDE',
    'FIRE',
    'DROUGHT',
    'HEATWAVE',
    'OTHER',
  ]),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  status: z.enum(['DRAFT', 'ACTIVE', 'MONITORING']).optional(),
  location: z.object({
    address: z.string().trim().max(300).optional().default(''),
    district: z.string().trim().min(2, 'District is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    coordinates: z
      .object({
        type: z.literal('Point').optional().default('Point'),
        coordinates: coordinatesSchema,
      })
      .optional(),
  }),
  affectedAreas: z.array(z.string().trim().min(1)).optional().default([]),
  isSimulated: z.boolean().optional().default(true),
});

const updateIncidentSchema = createIncidentSchema.partial();

const changeIncidentStatusSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'MONITORING', 'RESOLVED', 'CLOSED', 'ARCHIVED']),
  reason: z.string().trim().max(500).optional().default(''),
});

module.exports = {
  createIncidentSchema,
  updateIncidentSchema,
  changeIncidentStatusSchema,
};
