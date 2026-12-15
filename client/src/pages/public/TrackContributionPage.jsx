import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  TextField,
  Button,
  Stack,
  Alert,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Divider,
} from '@mui/material';
import api, { getApiErrorMessage } from '../../services/api';
import OtpVerificationStep from '../../components/common/OtpVerificationStep';
import StatusChip from '../../components/common/StatusChip';

export default function TrackContributionPage() {
  const [searchParams] = useSearchParams();
  const [reference, setReference] = useState(searchParams.get('ref') || '');
  const [verifiedOtp, setVerifiedOtp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tracking, setTracking] = useState(null);

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!verifiedOtp || !reference.trim()) return;
    setError('');
    setLoading(true);
    try {
      const { data } = await api.get(
        `/submissions/track/${encodeURIComponent(reference.trim())}`,
        { headers: { 'x-otp-token': verifiedOtp.verificationToken } }
      );
      setTracking(data.data);
    } catch (err) {
      setTracking(null);
      setError(getApiErrorMessage(err, 'Unable to locate submission or contact mismatch'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box maxWidth={820} mx="auto">
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Track Your Submission or Contribution
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Enter your reference number and complete a fresh OTP verification to view private review notes,
        allocation status, and delivery confirmation.
      </Typography>

      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 3 }}>
          <form onSubmit={handleTrack}>
            <Stack spacing={2.5}>
              {error && <Alert severity="error">{error}</Alert>}

              <TextField
                label="Submission Reference Number (e.g., RB-20261214-...)"
                required
                fullWidth
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />

              <OtpVerificationStep
                purpose="submission_tracking"
                label="Verify Contributor Contact (Fresh OTP)"
                onVerified={setVerifiedOtp}
              />

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={loading || !verifiedOtp || !reference.trim()}
              >
                {loading ? 'Fetching Progress...' : 'View Submission Progress'}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>

      {tracking && (
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {tracking.referenceCode} — {tracking.details?.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Type: {tracking.submissionType} · Category: {tracking.details?.category} · Quantity:{' '}
                  {tracking.details?.quantity} {tracking.details?.unit}
                </Typography>
              </Box>
              <StatusChip value={tracking.verificationStatus} size="medium" />
            </Stack>

            {tracking.verificationNotes && (
              <Alert severity="info" sx={{ mt: 2 }}>
                <strong>Institutional Remarks:</strong> {tracking.verificationNotes}
              </Alert>
            )}

            <Divider sx={{ my: 2.5 }} />

            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              Verification &amp; Fulfilment Timeline
            </Typography>
            <Stepper orientation="vertical" activeStep={tracking.timeline.filter((t) => t.completed).length}>
              {tracking.timeline.map((step) => (
                <Step key={step.step} completed={step.completed} active={step.completed}>
                  <StepLabel>
                    <Typography fontWeight={step.completed ? 700 : 400}>{step.step}</Typography>
                  </StepLabel>
                  <StepContent>
                    {step.at && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        {new Date(step.at).toLocaleString()}
                      </Typography>
                    )}
                    {step.remarks && (
                      <Typography variant="body2">{step.remarks}</Typography>
                    )}
                  </StepContent>
                </Step>
              ))}
            </Stepper>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
