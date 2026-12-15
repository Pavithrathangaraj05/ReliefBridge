import api from './api';

export const paymentService = {
  listCampaigns: async (incidentId = '') => {
    const query = incidentId ? `?incidentId=${encodeURIComponent(incidentId)}` : '';
    const { data } = await api.get(`/campaigns${query}`);
    return data.data;
  },

  createDonationOrder: async ({ campaignId, amount, donor, otpToken }) => {
    const { data } = await api.post(
      '/donations/create-order',
      { campaignId, amount, donor },
      { headers: { 'x-otp-token': otpToken } }
    );
    return data.data;
  },

  verifyPayment: async ({
    donationReference,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  }) => {
    const { data } = await api.post('/donations/verify-payment', {
      donationReference,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });
    return data.data;
  },

  getReceipt: async (idOrRef) => {
    const { data } = await api.get(`/donations/receipt/${encodeURIComponent(idOrRef)}`);
    return data.data;
  },
};
