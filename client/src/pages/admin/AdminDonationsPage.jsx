import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Stack,
  Grid,
  Card,
  CardContent,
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
  MenuItem,
  Alert,
  LinearProgress,
  Tabs,
  Tab,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

const USAGE_CATEGORIES = [
  'WATER_PURCHASE',
  'FOOD_RATIONS',
  'MEDICAL_PROCUREMENT',
  'SHELTER_MATERIALS',
  'TRANSPORT_LOGISTICS',
  'CAMP_OPERATIONS',
  'OTHER',
];

export default function AdminDonationsPage() {
  const [tab, setTab] = useState(0);
  const [donations, setDonations] = useState([]);
  const [summary, setSummary] = useState(null);
  const [fundUsages, setFundUsages] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');

  const [usageOpen, setUsageOpen] = useState(false);
  const [usageForm, setUsageForm] = useState({
    campaignId: '',
    title: '',
    category: 'WATER_PURCHASE',
    amount: '1000',
    vendorOrPartner: '',
    voucherReference: '',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, sRes, uRes, cRes] = await Promise.all([
        api.get('/admin/donations?limit=50'),
        api.get('/admin/donations/summary'),
        api.get('/admin/donations/fund-usage'),
        api.get('/admin/campaigns?limit=50'),
      ]);
      setDonations(dRes.data.data || []);
      setSummary(sRes.data.data);
      setFundUsages(uRes.data.data || []);
      const campList = cRes.data.data || [];
      setCampaigns(campList);
      if (campList.length > 0 && !usageForm.campaignId) {
        setUsageForm((prev) => ({ ...prev, campaignId: campList[0]._id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRefund = async () => {
    if (!refundTarget) return;
    setError('');
    try {
      await api.post(`/admin/donations/${refundTarget._id}/refund`, { reason: refundReason });
      setRefundTarget(null);
      setRefundReason('');
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Refund failed'));
    }
  };

  const handleRecordUsage = async () => {
    setError('');
    try {
      await api.post('/admin/donations/fund-usage', {
        ...usageForm,
        amount: Number(usageForm.amount),
      });
      setUsageOpen(false);
      setUsageForm({ ...usageForm, title: '', vendorOrPartner: '', voucherReference: '', notes: '' });
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to record fund disbursement'));
    }
  };

  const totalDisbursed = fundUsages.reduce((s, u) => s + (u.amount || 0), 0);

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Monetary Donations &amp; Fund Utilization
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Track captured test-mode donations, refunds, and transparent fund usage disbursements.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setUsageOpen(true)}>
          Record Fund Usage
        </Button>
      </Stack>

      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}

      <Grid container spacing={2}>
        <Grid item xs={12} sm={4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Net Captured (Test Mode)</Typography>
            <Typography variant="h4" fontWeight={700} color="success.main">
              ₹{Number(summary?.totalCapturedNetAmount || 0).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Disbursed / Utilized</Typography>
            <Typography variant="h4" fontWeight={700} color="primary">
              ₹{Number(totalDisbursed).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card><CardContent>
            <Typography variant="caption" color="text.secondary">Unspent Balance</Typography>
            <Typography variant="h4" fontWeight={700}>
              ₹{Number(Math.max(0, (summary?.totalCapturedNetAmount || 0) - totalDisbursed)).toLocaleString('en-IN')}
            </Typography>
          </CardContent></Card>
        </Grid>
      </Grid>

      <Tabs value={tab} onChange={(_e, v) => setTab(v)}>
        <Tab label={`Donations (${donations.length})`} />
        <Tab label={`Fund Usage Ledger (${fundUsages.length})`} />
      </Tabs>

      {tab === 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Reference</TableCell>
                <TableCell>Donor</TableCell>
                <TableCell>Incident / Campaign</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Receipt</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {donations.map((d) => (
                <TableRow key={d._id}>
                  <TableCell><strong>{d.donationReference}</strong></TableCell>
                  <TableCell>
                    {d.donor?.name}
                    <Typography variant="caption" display="block" color="text.secondary">
                      {d.donor?.contact}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {d.incidentId?.incidentCode}
                    <Typography variant="caption" display="block" color="text.secondary">
                      {d.campaignId?.title}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">₹{d.amount}</TableCell>
                  <TableCell>{d.receiptNumber || '—'}</TableCell>
                  <TableCell><StatusChip value={d.paymentStatus} /></TableCell>
                  <TableCell align="right">
                    {['CAPTURED', 'PARTIALLY_REFUNDED'].includes(d.paymentStatus) && (
                      <Button
                        size="small"
                        color="error"
                        onClick={() => {
                          setRefundTarget(d);
                          setRefundReason('');
                        }}
                      >
                        Refund
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {tab === 1 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell>
                <TableCell>Incident</TableCell>
                <TableCell>Purpose</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Vendor / Partner</TableCell>
                <TableCell>Voucher</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {fundUsages.map((u) => (
                <TableRow key={u._id}>
                  <TableCell><strong>{u.usageCode}</strong></TableCell>
                  <TableCell>{u.incidentId?.incidentCode}</TableCell>
                  <TableCell>{u.title}</TableCell>
                  <TableCell>{u.category}</TableCell>
                  <TableCell>{u.vendorOrPartner}</TableCell>
                  <TableCell>{u.voucherReference || '—'}</TableCell>
                  <TableCell align="right"><strong>₹{Number(u.amount).toLocaleString('en-IN')}</strong></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={Boolean(refundTarget)} onClose={() => setRefundTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Process Refund — {refundTarget?.donationReference}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Full refund of ₹{refundTarget?.amount} in Razorpay Test Mode.
            </Typography>
            <TextField
              label="Refund Reason (Audited)"
              fullWidth
              required
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRefundTarget(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleRefund} disabled={!refundReason}>
            Confirm Refund
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={usageOpen} onClose={() => setUsageOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Record Transparent Fund Disbursement</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Campaign *"
              fullWidth
              value={usageForm.campaignId}
              onChange={(e) => setUsageForm({ ...usageForm, campaignId: e.target.value })}
            >
              {campaigns.map((c) => (
                <MenuItem key={c._id} value={c._id}>
                  {c.incidentId?.incidentCode} — {c.title} (Avail: ₹{Number(c.remainingBalance || 0).toLocaleString('en-IN')})
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Expenditure Title *"
              fullWidth
              value={usageForm.title}
              onChange={(e) => setUsageForm({ ...usageForm, title: e.target.value })}
            />
            <Stack direction="row" spacing={2}>
              <TextField
                select
                label="Category *"
                fullWidth
                value={usageForm.category}
                onChange={(e) => setUsageForm({ ...usageForm, category: e.target.value })}
              >
                {USAGE_CATEGORIES.map((cat) => (
                  <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                ))}
              </TextField>
              <TextField
                label="Amount (INR) *"
                type="number"
                fullWidth
                value={usageForm.amount}
                onChange={(e) => setUsageForm({ ...usageForm, amount: e.target.value })}
              />
            </Stack>
            <TextField
              label="Vendor / Partner Organization *"
              fullWidth
              value={usageForm.vendorOrPartner}
              onChange={(e) => setUsageForm({ ...usageForm, vendorOrPartner: e.target.value })}
            />
            <TextField
              label="Voucher / Invoice Reference"
              fullWidth
              value={usageForm.voucherReference}
              onChange={(e) => setUsageForm({ ...usageForm, voucherReference: e.target.value })}
            />
            <TextField
              label="Public Transparency Notes"
              multiline
              rows={2}
              fullWidth
              value={usageForm.notes}
              onChange={(e) => setUsageForm({ ...usageForm, notes: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUsageOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleRecordUsage}>Save Disbursement</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
