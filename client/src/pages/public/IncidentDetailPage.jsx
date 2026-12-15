import React, { useEffect, useState } from 'react';
import { useParams, Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Stack,
  Chip,
  Button,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Alert,
} from '@mui/material';
import api from '../../services/api';
import StatusChip from '../../components/common/StatusChip';
import IncidentMap from '../../components/maps/IncidentMap';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const [summary, setSummary] = useState(null);
  const [needs, setNeeds] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/incidents/${id}/summary`),
      api.get(`/incidents/${id}/needs?limit=50`),
      api.get(`/incidents/${id}/resources?limit=50`),
    ])
      .then(([sumRes, needsRes, resRes]) => {
        if (!active) return;
        setSummary(sumRes.data.data);
        setNeeds(needsRes.data.data || []);
        setResources(resRes.data.data || []);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Failed to load incident');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <LinearProgress />;
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!summary?.incident) return <Alert severity="warning">Incident not found.</Alert>;

  const { incident, campaigns = [], fundUsages = [] } = summary;

  return (
    <Stack spacing={3}>
      <Box>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }} flexWrap="wrap">
          <Chip label={incident.incidentCode} variant="outlined" />
          <Chip label={incident.category} />
          <StatusChip value={incident.severity} />
          <StatusChip value={incident.status} />
          <Chip label={`${summary.volunteersCount || 0} Verified Volunteers`} color="secondary" variant="outlined" />
        </Stack>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          {incident.title}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 1 }}>
          {incident.description}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Location: {incident.location?.address}, {incident.location?.district}, {incident.location?.state} ·
          Last Updated: {new Date(incident.updatedAt).toLocaleString()}
        </Typography>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <Button component={RouterLink} to={`/report-need?incidentId=${id}`} variant="contained" color="warning">
          Report a Need for This Incident
        </Button>
        <Button component={RouterLink} to={`/contribute-resources?incidentId=${id}`} variant="contained" color="secondary">
          Offer Resources
        </Button>
        <Button component={RouterLink} to={`/donate?incidentId=${id}`} variant="outlined">
          Donate to This Incident&apos;s Campaign
        </Button>
      </Stack>

      <Grid container spacing={2}>
        <Grid item xs={6} md={2}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Required</Typography>
            <Typography variant="h5" fontWeight={700}>{summary.totalRequired}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Allocated</Typography>
            <Typography variant="h5" fontWeight={700} color="primary">{summary.totalAllocated}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Delivered</Typography>
            <Typography variant="h5" fontWeight={700} color="success.main">{summary.totalReceived}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Shortage</Typography>
            <Typography variant="h5" fontWeight={700} color="error.main">{summary.totalOutstanding}</Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Funds Captured</Typography>
            <Typography variant="h5" fontWeight={700} color="secondary.main">
              ₹{Number(summary.totalDonationsCaptured || 0).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Funds Utilized</Typography>
            <Typography variant="h5" fontWeight={700}>
              ₹{Number(summary.totalDisbursed || 0).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
      </Grid>

      <IncidentMap incidents={[incident]} height={240} />

      <Box>
        <Typography variant="h6" fontWeight={700} gutterBottom>
          Verified Needs &amp; Outstanding Shortages
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Urgency</TableCell>
                <TableCell align="right">Required</TableCell>
                <TableCell align="right">Allocated</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Shortage</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {needs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">No verified needs recorded yet.</TableCell>
                </TableRow>
              ) : (
                needs.map((n) => (
                  <TableRow key={n._id}>
                    <TableCell><strong>{n.itemName}</strong></TableCell>
                    <TableCell>{n.category}</TableCell>
                    <TableCell><StatusChip value={n.urgency} /></TableCell>
                    <TableCell align="right">{n.requiredQuantity} {n.unit}</TableCell>
                    <TableCell align="right">{n.allocatedQuantity}</TableCell>
                    <TableCell align="right">{n.receivedQuantity}</TableCell>
                    <TableCell align="right"><strong>{n.outstandingQuantity}</strong></TableCell>
                    <TableCell><StatusChip value={n.status} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Box>
        <Typography variant="h6" fontWeight={700} gutterBottom>
          Public-Safe Verified Resource Availability
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Resource</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Contributor Organization</TableCell>
                <TableCell align="right">Verified Stock</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell>Transport</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {resources.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">No verified resources available yet.</TableCell>
                </TableRow>
              ) : (
                resources.map((r) => (
                  <TableRow key={r._id}>
                    <TableCell><strong>{r.itemName}</strong></TableCell>
                    <TableCell>{r.category}</TableCell>
                    <TableCell>{r.organization}</TableCell>
                    <TableCell align="right">{r.verifiedQuantity} {r.unit}</TableCell>
                    <TableCell align="right"><strong>{r.availableQuantity} {r.unit}</strong></TableCell>
                    <TableCell>{r.transportAvailable ? 'Available' : 'Pickup needed'}</TableCell>
                    <TableCell><StatusChip value={r.availabilityStatus} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* Incident-specific Campaign & Monetary Usage */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Dedicated Incident Fundraising Campaign(s)
              </Typography>
              {campaigns.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No active fundraising campaigns for this incident.
                </Typography>
              ) : (
                <Stack spacing={2}>
                  {campaigns.map((c) => {
                    const pct = Math.min(100, Math.round(((c.raisedAmount || 0) / c.targetAmount) * 100));
                    return (
                      <Box key={c._id} sx={{ p: 1.5, border: '1px solid #E2E8F0', borderRadius: 2 }}>
                        <Typography variant="subtitle2" fontWeight={700}>{c.title}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                          {c.description}
                        </Typography>
                        <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 4, mb: 0.5 }} />
                        <Typography variant="caption" display="block">
                          Captured: ₹{Number(c.raisedAmount || 0).toLocaleString('en-IN')} / ₹{Number(c.targetAmount).toLocaleString('en-IN')} · Utilized: ₹{Number(c.disbursedAmount || 0).toLocaleString('en-IN')}
                        </Typography>
                        <Button
                          component={RouterLink}
                          to={`/donate?incidentId=${id}&campaignId=${c._id}`}
                          size="small"
                          variant="contained"
                          sx={{ mt: 1 }}
                        >
                          Donate to This Campaign
                        </Button>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Incident Monetary Fund Utilization Transparency
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Captured: <strong>₹{Number(summary.totalDonationsCaptured || 0).toLocaleString('en-IN')}</strong> ·
                Disbursed: <strong>₹{Number(summary.totalDisbursed || 0).toLocaleString('en-IN')}</strong> ·
                Unspent Balance: <strong>₹{Number(summary.remainingFunds || 0).toLocaleString('en-IN')}</strong>
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Voucher</TableCell>
                      <TableCell>Purpose</TableCell>
                      <TableCell>Category</TableCell>
                      <TableCell align="right">Amount</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {fundUsages.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} align="center">No disbursements recorded yet.</TableCell>
                      </TableRow>
                    ) : (
                      fundUsages.map((u) => (
                        <TableRow key={u._id}>
                          <TableCell><strong>{u.usageCode}</strong></TableCell>
                          <TableCell>
                            {u.title}
                            <Typography variant="caption" display="block" color="text.secondary">
                              {u.vendorOrPartner}
                            </Typography>
                          </TableCell>
                          <TableCell>{u.category}</TableCell>
                          <TableCell align="right">₹{Number(u.amount).toLocaleString('en-IN')}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
}
