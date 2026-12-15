const { z } = require('zod');

const createOrderSchema = z.object({
  campaignId: z.string().trim().min(12, 'Valid campaign ID is required'),
  amount: z.number().min(10, 'Minimum test donation amount is INR 10').max(1000000),
  donor: z.object({
    name: z.string().trim().min(2, 'Donor name is required').max(120),
  }),
  otpToken: z.string().optional(),
});

const verifyPaymentSchema = z.object({
  donationReference: z.string().trim().optional(),
  razorpay_order_id: z.string().trim().min(5),
  razorpay_payment_id: z.string().trim().min(5),
  razorpay_signature: z.string().trim().min(10),
});

const refundSchema = z.object({
  amount: z.number().positive().optional(),
  reason: z.string().trim().min(3, 'Refund reason is required').max(500),
});

const createFundUsageSchema = z.object({
  campaignId: z.string().trim().min(12, 'Valid campaign ID is required'),
  title: z.string().trim().min(3, 'Usage title is required').max(180),
  category: z
    .enum([
      'WATER_PURCHASE',
      'FOOD_RATIONS',
      'MEDICAL_PROCUREMENT',
      'SHELTER_MATERIALS',
      'TRANSPORT_LOGISTICS',
      'CAMP_OPERATIONS',
      'OTHER',
    ])
    .default('OTHER'),
  amount: z.number().positive('Disbursement amount must be greater than zero'),
  vendorOrPartner: z.string().trim().min(2, 'Vendor or partner name is required').max(150),
  voucherReference: z.string().trim().max(80).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

module.exports = {
  createOrderSchema,
  verifyPaymentSchema,
  refundSchema,
  createFundUsageSchema,
};
