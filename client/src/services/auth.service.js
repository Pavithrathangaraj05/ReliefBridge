import api from './api';

export const authService = {
  requestPublicOtp: async ({ contact, contactType, purpose }) => {
    const { data } = await api.post('/auth/public/request-otp', {
      contact,
      contactType,
      purpose,
    });
    return data.data;
  },

  verifyPublicOtp: async ({ contact, contactType, purpose, otp }) => {
    const { data } = await api.post('/auth/public/verify-otp', {
      contact,
      contactType,
      purpose,
      otp,
    });
    return data.data;
  },

  adminLogin: async ({ email, password }) => {
    const { data } = await api.post('/auth/admin/login', { email, password });
    return data.data;
  },

  adminVerifyOtp: async ({ challengeToken, email, otp }) => {
    const { data } = await api.post('/auth/admin/verify-otp', {
      challengeToken,
      email,
      otp,
    });
    return data.data;
  },

  adminMe: async () => {
    const { data } = await api.get('/auth/admin/me');
    return data.data;
  },

  adminLogout: async () => {
    try {
      await api.post('/auth/admin/logout');
    } finally {
      localStorage.removeItem('rb_admin_access_token');
      localStorage.removeItem('rb_admin_refresh_token');
      localStorage.removeItem('rb_admin_profile');
    }
  },
};
