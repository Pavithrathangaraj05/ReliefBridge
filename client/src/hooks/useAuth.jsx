import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/auth.service';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(() => {
    try {
      const saved = localStorage.getItem('rb_admin_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('rb_admin_access_token')));

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('rb_admin_access_token');
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await authService.adminMe();
      setAdmin(profile);
      localStorage.setItem('rb_admin_profile', JSON.stringify(profile));
    } catch {
      setAdmin(null);
      localStorage.removeItem('rb_admin_access_token');
      localStorage.removeItem('rb_admin_refresh_token');
      localStorage.removeItem('rb_admin_profile');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const completeLogin = ({ accessToken, refreshToken, admin: adminProfile }) => {
    localStorage.setItem('rb_admin_access_token', accessToken);
    localStorage.setItem('rb_admin_refresh_token', refreshToken);
    localStorage.setItem('rb_admin_profile', JSON.stringify(adminProfile));
    setAdmin(adminProfile);
  };

  const logout = async () => {
    await authService.adminLogout();
    setAdmin(null);
  };

  return (
    <AuthContext.Provider value={{ admin, loading, completeLogin, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
