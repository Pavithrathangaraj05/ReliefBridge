import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Stack,
  Button,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Chip,
} from '@mui/material';
import api from '../../services/api';

export default function AdminOverviewPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard/summary')
      .then((res) => setSummary(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LinearProgress />;

  const kpis = [
    { label: 'Active Incidents', value: summary?.activeIncidents ?? 0, to: '/admin/incidents', color: '#C62828' },
    { label: 'Pending Reviews', value: summary?.pendingReviews ?? 0, to: '/admin/review-queue', color: '#ED6C02' },
    { label: 'Verified Contributions', value: summary?.verifiedContributions ?? 0, to: '/admin/review-queue', color: '#00897B' },
    { label: 'Active Allocations', value: summary?.activeAllocations ?? 0, to: '/admin/allocations', color: '#0F3D5E' },
    { label: 'Pending Deliveries', value: summary?.pendingDeliveries ?? 0, to: '/admin/deliveries', color: '#0288D1' },
    { label: 'Critical Shortages', value: summary?.criticalShortages ?? 0, to: '/admin/matching', color: '#B71C1C' },
    { label: 'Available Stock Units', value: summary?.totalAvailableStock ?? 0, to: '/admin/inventory', color: '#2E7D32' },
    {
      label: 'Test-Mode Captured Funds',
      value: `₹${Number(summary?.totalDonationsCaptured || 0).toLocaleString('en-IN')}`,
      to: '/admin/donations',
      color: '#6A1B9A',
    },
  ];

  const sequence = [
    { step: '1. Review new submissions', link: '/admin/review-queue', action: 'Open Queue' },
    { step: '2. Check inventory & shortages', link: '/admin/inventory', action: 'Inventory' },
    { step: '3. Approve suggested matches', link: '/admin/matching', action: 'Matching' },
    { step: '4. Monitor dispatch & receipt evidence', link: '/admin/deliveries', action: 'Deliveries' },
    { step: '5. Export & review audit logs', link: '/admin/analytics', action: 'Reports' },
  ];

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          Institutional Operations Overview
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Daily coordination summary across incident intake, stock reservations, dispatch, and audit logs.
        </Typography>
      </Box>

      <Grid container spacing={2}>
        {kpis.map((k) => (
          <Grid item xs={6} sm={4} lg={3} key={k.label}>
            <Card component={RouterLink} to={k.to} sx={{ textDecoration: 'none', display: 'block' }}>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  {k.label}
                </Typography>
                <Typography variant="h4" fontWeight={700} sx={{ color: k.color, mt: 0.5 }}>
                  {k.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="h6" fontWeight={700}>
              Daily Operational Sequence
            </Typography>
            <Chip
              label={`Overall Fulfilment: ${summary?.overallFulfilmentPercentage ?? 0}%`}
              color="primary"
            />
          </Stack>
          <List dense>
            {sequence.map((item) => (
              <ListItem
                key={item.step}
                secondaryAction={
                  <Button component={RouterLink} to={item.link} size="small" variant="outlined">
                    {item.action}
                  </Button>
                }
              >
                <ListItemText primary={item.step} />
              </ListItem>
            ))}
          </List>
        </CardContent>
      </Card>
    </Stack>
  );
}
