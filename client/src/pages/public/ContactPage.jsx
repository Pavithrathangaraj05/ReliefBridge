import React from 'react';
import { Typography, Stack, Card, CardContent, Alert } from '@mui/material';

export default function ContactPage() {
  return (
    <Stack spacing={3} maxWidth={800}>
      <Typography variant="h4" fontWeight={700}>
        Support &amp; Emergency Channel Notice
      </Typography>
      <Alert severity="error">
        For real-life emergencies, please call official emergency services (e.g., 112 in India, 911 in the US, or your local disaster helpline). Do not rely on this prototype for live emergency dispatch.
      </Alert>
      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Demo Institutional Coordination Desk
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            Institution: District Relief Coordination Office (Simulated Demo)
          </Typography>
          <Typography variant="body2" color="text.secondary" paragraph>
            Support Email: support@reliefbridge.demo.org
          </Typography>
          <Typography variant="body2" color="text.secondary">
            To report inaccurate information on a verified public record, use the &quot;Report Correction&quot;
            action on the Transparency Dashboard.
          </Typography>
        </CardContent>
      </Card>
    </Stack>
  );
}
