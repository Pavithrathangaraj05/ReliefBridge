import React from 'react';
import { Typography, Stack, Card, CardContent, Alert, Divider } from '@mui/material';

export default function AboutPage() {
  return (
    <Stack spacing={3} maxWidth={900}>
      <Typography variant="h4" fontWeight={700}>
        About ReliefBridge &amp; Verification Policy
      </Typography>
      <Alert severity="info">
        Demonstration Institution: <strong>District Relief Coordination Office (Simulated Prototype)</strong>.
        This application is built as an academic/assessment software engineering project and does not represent an official government agency.
      </Alert>

      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Institutional Coordination Model
          </Typography>
          <Typography variant="body2" paragraph>
            Public contributors can report needs, offer physical relief supplies, register as volunteers,
            submit ground condition updates, and contribute to Test-Mode fundraising campaigns without
            creating complex accounts. Every public submission requires OTP verification of the contributor&apos;s
            email or phone number.
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Why OTP Does Not Equal Automatic Verification
          </Typography>
          <Typography variant="body2" paragraph>
            OTP verification proves control of an email address or phone number at submission time. It does
            not prove that a supplier is authentic or that quantities are accurate. All submissions enter a
            protected institutional review queue where authorized coordinators verify details, inspect evidence,
            flag duplicates, and approve records before they enter official inventory or shortage calculations.
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Separated Physical &amp; Financial Workflows
          </Typography>
          <Typography variant="body2">
            Resource offers (food, water, medical supplies) and monetary donations are stored and processed
            in completely separate workflows. Monetary donations are demonstrated solely in Razorpay Test Mode
            and counted in public totals only after server-side signature or webhook capture confirmation.
          </Typography>
        </CardContent>
      </Card>
    </Stack>
  );
}
