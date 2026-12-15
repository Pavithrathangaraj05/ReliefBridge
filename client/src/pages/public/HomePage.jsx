import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  CardActions,
  Stack,
  Chip,
  LinearProgress,
  Alert,
  Paper,
} from '@mui/material';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import InventoryIcon from '@mui/icons-material/Inventory';
import VolunteerActivismIcon from '@mui/icons-material/VolunteerActivism';
import SearchIcon from '@mui/icons-material/Search';
import FavoriteIcon from '@mui/icons-material/Favorite';
import api from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function HomePage() {
  const [summary, setSummary] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/public/dashboard/summary'),
      api.get('/incidents?limit=4'),
    ])
      .then(([sumRes, incRes]) => {
        if (!active) return;
        setSummary(sumRes.data.data);
        setIncidents(incRes.data.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = [
    { label: 'Active Incidents', value: summary?.activeIncidents ?? '—', color: '#C62828' },
    { label: 'Verified Needs', value: summary?.verifiedNeedsCount ?? '—', color: '#0F3D5E' },
    { label: 'Verified Resource Offers', value: summary?.verifiedResourcesCount ?? '—', color: '#00897B' },
    { label: 'Deliveries Confirmed', value: summary?.deliveredCount ?? '—', color: '#2E7D32' },
    {
      label: 'Test-Mode Donations',
      value: summary ? `₹${Number(summary.totalDonationsCaptured || 0).toLocaleString('en-IN')}` : '—',
      color: '#6A1B9A',
    },
  ];

  return (
    <Stack spacing={4}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, md: 5 },
          borderRadius: 3,
          background: 'linear-gradient(135deg, #0F3D5E 0%, #1B5E7A 60%, #00897B 100%)',
          color: '#FFFFFF',
        }}
      >
        <Chip
          label="Institution-Managed · OTP-Verified · Transparent"
          sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#FFFFFF', mb: 2, fontWeight: 600 }}
        />
        <Typography variant="h3" fontWeight={700} gutterBottom sx={{ fontSize: { xs: '1.9rem', md: '2.75rem' } }}>
          Coordinated Disaster Relief with Verified Public Transparency
        </Typography>
        <Typography variant="body1" sx={{ maxWidth: 760, opacity: 0.92, mb: 3 }}>
          ReliefBridge connects public need reports, verified supplier &amp; NGO stock offers,
          volunteer registrations, and test-mode monetary contributions under a single institutional
          verification and allocation workflow.
        </Typography>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
          <Button
            component={RouterLink}
            to="/report-need"
            variant="contained"
            color="warning"
            size="large"
            startIcon={<ReportProblemIcon />}
          >
            Report a Need
          </Button>
          <Button
            component={RouterLink}
            to="/contribute-resources"
            variant="contained"
            color="secondary"
            size="large"
            startIcon={<InventoryIcon />}
          >
            Contribute Resources
          </Button>
          <Button
            component={RouterLink}
            to="/volunteer"
            variant="outlined"
            size="large"
            startIcon={<VolunteerActivismIcon />}
            sx={{ color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.6)' }}
          >
            Volunteer
          </Button>
          <Button
            component={RouterLink}
            to="/donate"
            variant="outlined"
            size="large"
            startIcon={<FavoriteIcon />}
            sx={{ color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.6)' }}
          >
            Donate (Test Mode)
          </Button>
          <Button
            component={RouterLink}
            to="/track"
            variant="text"
            size="large"
            startIcon={<SearchIcon />}
            sx={{ color: '#E2E8F0' }}
          >
            Track Submission
          </Button>
        </Stack>
      </Paper>

      {loading && <LinearProgress />}

      <Grid container spacing={2}>
        {stats.map((s) => (
          <Grid item xs={6} sm={4} md={2.4} key={s.label}>
            <Card>
              <CardContent>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  {s.label}
                </Typography>
                <Typography variant="h4" fontWeight={700} sx={{ color: s.color, mt: 0.5 }}>
                  {s.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Active &amp; Monitored Incidents
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Simulated disaster coordination records managed by the District Relief Coordination Office.
            </Typography>
          </Box>
          <Button component={RouterLink} to="/incidents" variant="outlined" size="small">
            View All Incidents
          </Button>
        </Stack>

        {incidents.length === 0 && !loading ? (
          <Alert severity="info">
            No published incidents yet. Run the database seed or publish an incident from the Admin portal.
          </Alert>
        ) : (
          <Grid container spacing={2.5}>
            {incidents.map((inc) => (
              <Grid item xs={12} md={6} key={inc._id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flex: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <Chip label={inc.incidentCode} size="small" variant="outlined" />
                      <StatusChip value={inc.severity} />
                      <StatusChip value={inc.status} />
                    </Stack>
                    <Typography variant="h6" fontWeight={700} gutterBottom>
                      {inc.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                      {inc.description}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Location: {inc.location?.district}, {inc.location?.state}
                    </Typography>
                  </CardContent>
                  <CardActions sx={{ px: 2, pb: 2 }}>
                    <Button
                      component={RouterLink}
                      to={`/incidents/${inc._id}`}
                      size="small"
                      variant="contained"
                    >
                      View Verified Needs &amp; Stock
                    </Button>
                    <Button
                      component={RouterLink}
                      to={`/report-need?incidentId=${inc._id}`}
                      size="small"
                    >
                      Report Need
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Box>
    </Stack>
  );
}
