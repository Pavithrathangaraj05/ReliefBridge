import React, { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  Button,
  Alert,
  Stack,
  Typography,
  MenuItem,
  Chip,
} from '@mui/material';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import SendIcon from '@mui/icons-material/Send';
import { authService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../services/api';

export default function OtpVerificationStep({
  purpose,
  onVerified,
  initialContact = '',
  label = 'Contact Verification (OTP)',
  allowedMethods = ['EMAIL', 'PHONE'],
  defaultMethod = 'EMAIL',
}) {
  const resolvedDefault = allowedMethods.includes(defaultMethod)
    ? defaultMethod
    : allowedMethods[0];
  const [contactType, setContactType] = useState(resolvedDefault);
  const [contact, setContact] = useState(initialContact);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleRequestOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await authService.requestPublicOtp({ contact, contactType, purpose });
      setOtpSent(true);
      setCooldown(30);
      if (res.devOtp) setDevOtpHint(res.devOtp);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to send OTP'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await authService.verifyPublicOtp({ contact, contactType, purpose, otp });
      setVerifiedToken(res.verificationToken);
      onVerified({
        verificationToken: res.verificationToken,
        contact: res.contact,
        contactType: res.contactType,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'OTP verification failed'));
    } finally {
      setLoading(false);
    }
  };

  if (verifiedToken) {
    return (
      <Alert severity="success" icon={<VerifiedUserIcon />}>
        Contact verified: <strong>{contact}</strong>. Ready to proceed.
      </Alert>
    );
  }

  return (
    <Box sx={{ p: 2, border: '1px solid #CBD5E1', borderRadius: 2, bgcolor: '#F8FAFC' }}>
      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
        {label}
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
        OTP confirms control of your email or phone for this specific action (5-minute expiry).
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}

      {devOtpHint && (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          {contactType === 'PHONE'
            ? 'Development/Test SMS Message Adapter OTP:'
            : 'Development/Test Email Adapter OTP:'}{' '}
          <Chip
            label={devOtpHint}
            size="small"
            color="primary"
            onClick={() => setOtp(devOtpHint)}
            sx={{ cursor: 'pointer', ml: 0.5 }}
          />{' '}
          (click chip to autofill)
        </Alert>
      )}

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
        <TextField
          select
          size="small"
          label="Method"
          value={contactType}
          disabled={allowedMethods.length === 1}
          onChange={(e) => setContactType(e.target.value)}
          sx={{ minWidth: 130 }}
        >
          {allowedMethods.includes('EMAIL') && <MenuItem value="EMAIL">Email</MenuItem>}
          {allowedMethods.includes('PHONE') && <MenuItem value="PHONE">Phone (SMS)</MenuItem>}
        </TextField>

        <TextField
          size="small"
          fullWidth
          label={contactType === 'EMAIL' ? 'Email Address' : 'Phone Number (e.g. +919876543210)'}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder={contactType === 'EMAIL' ? 'you@example.org' : '+919876543210'}
        />

        <Button
          variant="outlined"
          startIcon={<SendIcon />}
          disabled={loading || !contact || cooldown > 0}
          onClick={handleRequestOtp}
          sx={{ whiteSpace: 'nowrap', minWidth: 140 }}
        >
          {cooldown > 0 ? `Resend (${cooldown}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
        </Button>
      </Stack>

      {otpSent && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1.5 }}>
          <TextField
            size="small"
            label="6-Digit OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            inputProps={{ maxLength: 6 }}
            sx={{ maxWidth: 200 }}
          />
          <Button
            variant="contained"
            color="secondary"
            disabled={loading || otp.trim().length !== 6}
            onClick={handleVerifyOtp}
          >
            Verify Code
          </Button>
        </Stack>
      )}
    </Box>
  );
}
