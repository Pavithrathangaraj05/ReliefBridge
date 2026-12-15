import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Stack,
  Alert,
  Chip,
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { authService } from '../../services/auth.service';
import { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { completeLogin } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authService.adminLogin({ email, password });
      setChallengeToken(res.challengeToken);
      if (res.devOtp) setDevOtpHint(res.devOtp);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid institutional credentials'));
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authService.adminVerifyOtp({ challengeToken, email, otp });
      completeLogin(res);
      navigate('/admin');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid MFA OTP'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: '#F1F5F9',
        p: 2,
      }}
    >
      <Card sx={{ maxWidth: 440, width: '100%' }}>
        <CardContent sx={{ p: 4 }}>
          <Stack alignItems="center" spacing={1} sx={{ mb: 3 }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LockOutlinedIcon />
            </Box>
            <Typography variant="h5" fontWeight={700}>
              Institutional Admin Login
            </Typography>
            <Typography variant="caption" color="text.secondary" textAlign="center">
              District Relief Coordination Office · Protected 2-Step MFA
            </Typography>
          </Stack>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          {!challengeToken ? (
            <form onSubmit={handleCredentialsSubmit}>
              <Stack spacing={2}>
                <TextField
                  label="Institutional Email"
                  type="email"
                  required
                  fullWidth
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@reliefbridge.demo.org"
                />
                <TextField
                  label="Password"
                  type="password"
                  required
                  fullWidth
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button type="submit" variant="contained" size="large" disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify Credentials & Send MFA Code'}
                </Button>
                <Alert severity="info" sx={{ fontSize: 12 }}>
                 
                  <strong>pavithra.bt23@bitsathy.ac.in</strong> / 123456789
                </Alert>
              </Stack>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit}>
              <Stack spacing={2}>
                <Alert severity="success">
                  Credentials accepted. Enter the 6-digit MFA OTP sent to <strong>{email}</strong>.
                </Alert>
                {/* <Alert>
                  {otp}
                </Alert> */}
                {devOtpHint && (
                  <Alert severity="info">
                    Test-Mode MFA OTP:{' '}
                    <Chip
                      label={devOtpHint}
                      size="small"
                      color="primary"
                      onClick={() => setOtp(devOtpHint)}
                      sx={{ cursor: 'pointer' }}
                    />{' '}
                    (click to autofill)
                  </Alert>
                )}
                <TextField
                  label="6-Digit MFA OTP"
                  required
                  fullWidth
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  inputProps={{ maxLength: 6 }}
                />
                <Button type="submit" variant="contained" color="secondary" size="large" disabled={loading}>
                  {loading ? 'Signing In...' : 'Complete MFA Login'}
                </Button>
                <Button size="small" onClick={() => setChallengeToken('')}>
                  Back to Credentials
                </Button>
              </Stack>
            </form>
          )}

          <Box sx={{ mt: 3, textAlign: 'center' }}>
            <Button component={RouterLink} to="/" size="small">
              Return to Public Portal
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
