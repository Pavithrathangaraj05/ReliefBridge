import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Stack,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Chip,
} from '@mui/material';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function TransparencyPage() {
  const [summary, setSummary] = useState(null);
  const [shortages, setShortages] = useState([]);
  const [contributions, setContributions] = useState(null);
  const [allocations, setAllocations] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [fundUsage, setFundUsage] = useState(null);
  const [loading, setLoading] = useState(true);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionTargetId, setCorrectionTargetId] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionMsg, setCorrectionMsg] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/public/dashboard/summary'),
      api.get('/public/dashboard/shortages'),
      api.get('/public/dashboard/contributions'),
      api.get('/public/dashboard/allocations'),
      api.get('/public/dashboard/timeline'),
      api.get('/public/dashboard/fund-usage'),
    ])
      .then(([s, sh, c, a, t, f]) => {
        if (!active) return;
        setSummary(s.data.data);
        setShortages(sh.data.data || []);
        setContributions(c.data.data);
        setAllocations(a.data.data || []);
        setTimeline(t.data.data || []);
        setFundUsage(f.data.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitCorrection = async () => {
    try {
      await api.post(`/submissions/${correctionTargetId}/corrections`, {
        reason: correctionReason,
      });
      setCorrectionMsg('Correction report submitted for coordinator review.');
      setCorrectionOpen(false);
      setCorrectionReason('');
    } catch (err) {
      setCorrectionMsg(getApiErrorMessage(err, 'Failed to submit correction'));
    }
  };

  if (loading) return <LinearProgress />;

  const chartData = (contributions?.resourcesByCategory || []).map((r) => ({
    category: r._id,
    Verified: r.verifiedQuantity,
    Allocated: r.allocatedQuantity,
    Delivered: r.receivedQuantity,
  }));

  const fundChartData = (fundUsage?.byCategory || []).map((f) => ({
    category: f._id.replace(/_/g, ' '),
    Disbursed: f.amount,
  }));

  return (
    <Stack spacing={4}>
      <Box>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          Public Transparency Dashboard
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Live, anonymized institutional metrics showing verified needs, stock utilization, monetary fund disbursements, and confirmed deliveries.
        </Typography>
      </Box>

      {correctionMsg && <Alert severity="info">{correctionMsg}</Alert>}

      <Grid container spacing={2}>
        <Grid item xs={6} md={2.4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Need Fulfilment</Typography>
            <Typography variant="h4" fontWeight={700} color="primary">
              {summary?.overallFulfilmentPercentage ?? 0}%
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Verified Volunteers</Typography>
            <Typography variant="h4" fontWeight={700} color="secondary.main">
              {summary?.volunteersCount ?? 0}
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Captured Funds (Test)</Typography>
            <Typography variant="h4" fontWeight={700} color="success.main">
              ₹{Number(summary?.totalDonationsCaptured || 0).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={6} md={2.4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Disbursed Funds</Typography>
            <Typography variant="h4" fontWeight={700} color="primary">
              ₹{Number(summary?.totalDisbursedFunds || 0).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} md={2.4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Unspent Fund Balance</Typography>
            <Typography variant="h4" fontWeight={700}>
              ₹{Number(summary?.remainingFundsBalance || 0).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={7}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Verified Stock vs. Allocated &amp; Delivered by Category
              </Typography>
              <Box sx={{ height: 280, width: '100%' }}>
                <ResponsiveContainer>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="Verified" fill="#0F3D5E" />
                    <Bar dataKey="Allocated" fill="#00897B" />
                    <Bar dataKey="Delivered" fill="#2E7D32" />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={5}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Verified Relief Timeline
              </Typography>
              <Stack spacing={1.5} sx={{ maxHeight: 280, overflowY: 'auto' }}>
                {timeline.map((ev, idx) => (
                  <Box key={idx} sx={{ p: 1.25, borderLeft: '3px solid #0F3D5E', bgcolor: '#F8FAFC' }}>
                    <Typography variant="subtitle2" fontWeight={700}>
                      {ev.code} — {ev.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {ev.subtitle} · {new Date(ev.at).toLocaleString()}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Monetary Fund Usage Transparency Section */}
      {fundUsage && (
        <Box>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
            <Typography variant="h6" fontWeight={700}>
              Monetary Donations Utilization &amp; Disbursement Ledger (Test Mode)
            </Typography>
            <Chip
              color="secondary"
              label={`Utilization Rate: ${fundUsage.summary.utilizationPercentage}%`}
            />
          </Stack>
          <Grid container spacing={3}>
            <Grid item xs={12} lg={5}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    Spending Breakdown by Relief Category
                  </Typography>
                  <Box sx={{ height: 240, width: '100%' }}>
                    <ResponsiveContainer>
                      <BarChart data={fundChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="Disbursed" fill="#00897B" />
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} lg={7}>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Code</TableCell>
                      <TableCell>Incident</TableCell>
                      <TableCell>Purpose &amp; Partner</TableCell>
                      <TableCell>Category</TableCell>
                      <TableCell align="right">Amount</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {fundUsage.disbursements.map((d) => (
                      <TableRow key={d._id}>
                        <TableCell><strong>{d.usageCode}</strong></TableCell>
                        <TableCell>{d.incidentId?.incidentCode}</TableCell>
                        <TableCell>
                          {d.title}
                          <Typography variant="caption" display="block" color="text.secondary">
                            {d.vendorOrPartner} · {d.voucherReference}
                          </Typography>
                        </TableCell>
                        <TableCell>{d.category}</TableCell>
                        <TableCell align="right"><strong>₹{Number(d.amount).toLocaleString('en-IN')}</strong></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Grid>
          </Grid>
        </Box>
      )}

      <Box>
        <Typography variant="h6" fontWeight={700} gutterBottom>
          Current Verified Shortages
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Incident</TableCell>
                <TableCell>Item</TableCell>
                <TableCell>Urgency</TableCell>
                <TableCell align="right">Required</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Outstanding Shortage</TableCell>
                <TableCell>Fulfilment</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shortages.map((s) => (
                <TableRow key={s._id}>
                  <TableCell>{s.incident?.incidentCode}</TableCell>
                  <TableCell><strong>{s.itemName}</strong> ({s.category})</TableCell>
                  <TableCell><StatusChip value={s.urgency} /></TableCell>
                  <TableCell align="right">{s.requiredQuantity} {s.unit}</TableCell>
                  <TableCell align="right">{s.receivedQuantity}</TableCell>
                  <TableCell align="right"><strong>{s.outstandingQuantity}</strong></TableCell>
                  <TableCell sx={{ minWidth: 120 }}>
                    <LinearProgress variant="determinate" value={s.fulfilmentPercentage} sx={{ height: 8, borderRadius: 4 }} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="h6" fontWeight={700}>
            Verified Allocation &amp; Delivery Progress
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setCorrectionOpen(true)}
          >
            Report Inaccurate Entry
          </Button>
        </Stack>
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Allocation</TableCell>
                <TableCell>Incident</TableCell>
                <TableCell>Need Item</TableCell>
                <TableCell>Provider Organization</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell>Destination</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {allocations.map((a) => (
                <TableRow key={a._id}>
                  <TableCell><strong>{a.allocationCode}</strong></TableCell>
                  <TableCell>{a.incident?.incidentCode}</TableCell>
                  <TableCell>{a.needItem}</TableCell>
                  <TableCell>{a.providerOrganization}</TableCell>
                  <TableCell align="right">{a.allocatedQuantity} {a.unit}</TableCell>
                  <TableCell>{a.destination}</TableCell>
                  <TableCell><StatusChip value={a.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Dialog open={correctionOpen} onClose={() => setCorrectionOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Report Correction on a Public Record</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Submission ID"
              fullWidth
              value={correctionTargetId}
              onChange={(e) => setCorrectionTargetId(e.target.value)}
              helperText="Paste the Submission ObjectId if reporting an inaccurate entry"
            />
            <TextField
              label="Correction Details / Reason"
              multiline
              rows={3}
              fullWidth
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCorrectionOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitCorrection} disabled={!correctionTargetId || !correctionReason}>
            Submit Correction
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
