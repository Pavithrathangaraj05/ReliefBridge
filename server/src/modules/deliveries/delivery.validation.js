const { z } = require('zod');

const createDeliverySchema = z.object({
  allocationId: z.string().trim().min(12, 'Valid allocation ID is required'),
  volunteerId: z.string().trim().optional().nullable(),
  remarks: z.string().trim().max(500).optional().default(''),
});

const dispatchDeliverySchema = z.object({
  dispatchedQuantity: z.coerce.number().positive('Dispatched quantity must be greater than zero'),
  dispatchEvidence: z.array(z.string()).optional().default([]),
  remarks: z.string().trim().max(500).optional().default(''),
});

const receiveDeliverySchema = z.object({
  receivedQuantity: z.coerce.number().min(0, 'Received quantity cannot be negative'),
  confirmedBy: z.string().trim().min(2, 'Recipient confirmation name is required').max(120),
  confirmationMethod: z.string().trim().max(80).optional().default('RECEIPT_SIGN_OFF'),
  receiptEvidence: z.array(z.string()).optional().default([]),
  remarks: z.string().trim().max(500).optional().default(''),
});

const failDeliverySchema = z.object({
  remarks: z.string().trim().min(3, 'Failure reason is required').max(500),
});

module.exports = {
  createDeliverySchema,
  dispatchDeliverySchema,
  receiveDeliverySchema,
  failDeliverySchema,
};
