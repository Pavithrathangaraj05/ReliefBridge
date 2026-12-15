import React from 'react';
import { Typography, Stack, Card, CardContent, Alert, Divider } from '@mui/material';
import { useAuth } from '../../hooks/useAuth';

export default function AdminSettingsPage() {
  const { admin } = useAuth();

  return (
    <Stack spacing={3} maxWidth={760}>
      <Typography variant="h4" fontWeight={700}>
        Institution &amp; Security Settings
      </Typography>
      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Active Administrator Profile
          </Typography>
          <Typography variant="body2"><strong>Name:</strong> {admin?.name}</Typography>
          <Typography variant="body2"><strong>Email:</strong> {admin?.email}</Typography>
          <Typography variant="body2"><strong>Role:</strong> {admin?.role}</Typography>
          <Typography variant="body2"><strong>Institution:</strong> {admin?.institutionName}</Typography>
          <Typography variant="body2">
            <strong>MFA Enabled:</strong> {admin?.mfaEnabled ? 'Yes (Email OTP)' : 'No'}
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Alert severity="info">
            External adapters (SMTP Email, Razorpay Test Mode, Cloudinary) are configured via environment variables in <code>server/.env</code>. When credentials are absent, ReliefBridge uses clearly labeled development/test adapters.
          </Alert>
        </CardContent>
      </Card>
    </Stack>
  );
}
