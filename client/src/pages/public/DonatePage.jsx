import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  TextField,
  MenuItem,
  Button,
  Stack,
  Alert,
  Grid,
  LinearProgress,
  Divider,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';
import FavoriteIcon from '@mui/icons-material/Favorite';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import api, { getApiErrorMessage } from '../../services/api';
import { paymentService } from '../../services/payment.service';
import OtpVerificationStep from '../../components/common/OtpVerificationStep';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function DonatePage() {
  const [searchParams] = useSearchParams();
  const [incidents, setIncidents] = useState([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState(
    searchParams.get('incidentId') || ''
  );
  const [campaigns, setCampaigns] = useState([]);
  const [campaignId, setCampaignId] = useState(searchParams.get('campaignId') || '');
  const [fundUsage, setFundUsage] = useState(null);

  const [amount, setAmount] = useState('500');
  const [donorName, setDonorName] = useState('');
  const [verifiedOtp, setVerifiedOtp] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orderResult, setOrderResult] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [lookupRef, setLookupRef] = useState('');

  useEffect(() => {
    api
      .get('/incidents?limit=50')
      .then((res) => {
        const list = res.data.data || [];
        setIncidents(list);
        if (!searchParams.get('incidentId') && list.length > 0) {
          setSelectedIncidentId(list[0]._id);
        }
      })
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => {
    if (!selectedIncidentId) return;
    Promise.all([
      paymentService.listCampaigns(selectedIncidentId),
      api.get(`/public/dashboard/fund-usage?incidentId=${encodeURIComponent(selectedIncidentId)}`),
    ])
      .then(([campList, usageRes]) => {
        const list = campList || [];
        setCampaigns(list);
        if (list.length > 0) {
          const requested = searchParams.get('campaignId');
          const match = list.find((c) => c._id === requested);
          setCampaignId(match ? match._id : list[0]._id);
        } else {
          setCampaignId('');
        }
        setFundUsage(usageRes.data.data);
      })
      .catch(() => {});
  }, [selectedIncidentId, searchParams]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!verifiedOtp) {
      setError('Please complete OTP contact verification first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const order = await paymentService.createDonationOrder({
        campaignId,
        amount: Number(amount),
        donor: { name: donorName },
        otpToken: verifiedOtp.verificationToken,
      });
      setOrderResult(order);

      if (!order.isSimulatedAdapter) {
        const loaded = await loadRazorpayScript();
        if (!loaded) {
          setError('Unable to load Razorpay Checkout script.');
          return;
        }
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: 'ReliefBridge (Test Mode)',
          description: order.campaignTitle,
          order_id: order.orderId,
          handler: async (response) => {
            try {
              const verified = await paymentService.verifyPayment({
                donationReference: order.donationReference,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              const rcp = await paymentService.getReceipt(verified.donationReference);
              setReceipt(rcp);
            } catch (verErr) {
              setError(getApiErrorMessage(verErr, 'Signature verification failed'));
            }
          },
          prefill: {
            name: donorName,
            email: verifiedOtp.contactType === 'EMAIL' ? verifiedOtp.contact : undefined,
            contact: verifiedOtp.contactType === 'PHONE' ? verifiedOtp.contact : undefined,
          },
          theme: { color: '#0F3D5E' },
        });
        rzp.open();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create donation order'));
    } finally {
      setLoading(false);
    }
  };

  const handleLookupReceipt = async () => {
    if (!lookupRef.trim()) return;
    setError('');
    try {
      const rcp = await paymentService.getReceipt(lookupRef.trim());
      setReceipt(rcp);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Receipt not found'));
    }
  };

  const selectedIncident = incidents.find((i) => i._id === selectedIncidentId);

  return (
    <Stack spacing={3} maxWidth={1020} mx="auto">
      <Box>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          Incident Monetary Donations (Razorpay Test Mode)
        </Typography>
        <Alert severity="warning">
          <strong>Assessment Prototype Disclaimer:</strong> Each incident maintains its own dedicated Test-Mode campaign and fund utilization ledger. Do not enter real card/UPI credentials.
        </Alert>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                Contribute to an Incident&apos;s Test Campaign
              </Typography>

              {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

              {orderResult && orderResult.isSimulatedAdapter && !receipt && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  <strong>Pending Order Created (Test Adapter):</strong> Reference{' '}
                  <code>{orderResult.donationReference}</code> · Order <code>{orderResult.orderId}</code>.
                  <br />
                  Because live Razorpay Test API keys (<code>RAZORPAY_KEY_ID</code> / <code>RAZORPAY_KEY_SECRET</code>) are not configured in <code>server/.env</code>, this donation remains <strong>PENDING</strong> and is <strong>not</strong> counted in public captured totals.
                </Alert>
              )}

              {receipt && (
                <Alert severity="success" sx={{ mb: 2 }} icon={<ReceiptLongIcon />}>
                  <strong>Payment Captured (Test Mode)</strong> · Receipt: <strong>{receipt.receiptNumber}</strong> ·
                  Amount: ₹{receipt.amount} · Donor: {receipt.donorName}
                </Alert>
              )}

              <form onSubmit={handleCreateOrder}>
                <Stack spacing={2.5}>
                  <TextField
                    select
                    label="1. Select Disaster Incident"
                    fullWidth
                    value={selectedIncidentId}
                    onChange={(e) => setSelectedIncidentId(e.target.value)}
                    required
                  >
                    {incidents.map((inc) => (
                      <MenuItem key={inc._id} value={inc._id}>
                        {inc.incidentCode} — {inc.title} ({inc.location?.district})
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    label="2. Active Campaign for This Incident"
                    fullWidth
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    required
                    disabled={campaigns.length === 0}
                    helperText={
                      campaigns.length === 0
                        ? 'No active campaign found for the selected incident.'
                        : 'Campaigns are scoped strictly to the selected incident.'
                    }
                  >
                    {campaigns.map((c) => (
                      <MenuItem key={c._id} value={c._id}>
                        {c.title} (Captured: ₹{Number(c.raisedAmount || 0).toLocaleString('en-IN')} / ₹{Number(c.targetAmount).toLocaleString('en-IN')})
                      </MenuItem>
                    ))}
                  </TextField>

                  <Stack direction="row" spacing={1}>
                    {[250, 500, 1000, 2500].map((preset) => (
                      <Chip
                        key={preset}
                        label={`₹${preset}`}
                        color={Number(amount) === preset ? 'primary' : 'default'}
                        onClick={() => setAmount(String(preset))}
                      />
                    ))}
                  </Stack>

                  <TextField
                    label="Donation Amount (INR)"
                    type="number"
                    required
                    fullWidth
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    inputProps={{ min: 10 }}
                  />

                  <TextField
                    label="Donor Full Name"
                    required
                    fullWidth
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                  />

                  <OtpVerificationStep purpose="donation" onVerified={setVerifiedOtp} />

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    startIcon={<FavoriteIcon />}
                    disabled={loading || !verifiedOtp || !campaignId}
                  >
                    {loading ? 'Creating Order...' : 'Proceed to Test-Mode Checkout'}
                  </Button>
                </Stack>
              </form>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Typography variant="h6" fontWeight={700} gutterBottom>
                  {selectedIncident ? `${selectedIncident.incidentCode} Campaign` : 'Incident Campaign'}
                </Typography>
                {campaigns.length === 0 ? (
                  <Alert severity="info">Select an incident with an active campaign.</Alert>
                ) : (
                  <Stack spacing={2}>
                    {campaigns.map((c) => {
                      const pct = Math.min(100, Math.round(((c.raisedAmount || 0) / c.targetAmount) * 100));
                      return (
                        <Box key={c._id} sx={{ p: 1.5, border: '1px solid #E2E8F0', borderRadius: 2 }}>
                          <Chip label={selectedIncident?.incidentCode} size="small" color="primary" sx={{ mb: 1 }} />
                          <Typography variant="subtitle2" fontWeight={700}>{c.title}</Typography>
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                            {c.description}
                          </Typography>
                          <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 4, mb: 0.75 }} />
                          <Typography variant="caption" display="block">
                            Captured: <strong>₹{Number(c.raisedAmount || 0).toLocaleString('en-IN')}</strong> / ₹{Number(c.targetAmount).toLocaleString('en-IN')} ({pct}%)
                          </Typography>
                          <Typography variant="caption" color="text.secondary" display="block">
                            Disbursed: ₹{Number(c.disbursedAmount || 0).toLocaleString('en-IN')} · Unspent Balance: ₹{Number(c.remainingBalance || 0).toLocaleString('en-IN')}
                          </Typography>
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </CardContent>
            </Card>

            {fundUsage && (
              <Card>
                <CardContent>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    Incident Fund Utilization Snapshot
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    Captured: ₹{Number(fundUsage.summary.totalCapturedFunds).toLocaleString('en-IN')} ·
                    Disbursed: ₹{Number(fundUsage.summary.totalDisbursedFunds).toLocaleString('en-IN')} ({fundUsage.summary.utilizationPercentage}%)
                  </Typography>
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Purpose</TableCell>
                          <TableCell align="right">Spent</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {fundUsage.disbursements.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={2} align="center">No disbursements yet.</TableCell>
                          </TableRow>
                        ) : (
                          fundUsage.disbursements.map((u) => (
                            <TableRow key={u._id}>
                              <TableCell>
                                <Typography variant="caption" fontWeight={600} display="block">{u.title}</Typography>
                                <Typography variant="caption" color="text.secondary">{u.voucherReference}</Typography>
                              </TableCell>
                              <TableCell align="right">₹{Number(u.amount).toLocaleString('en-IN')}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardContent>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Verify / Lookup Donation Receipt
                </Typography>
                <Stack direction="row" spacing={1}>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="DON-DEMO-001 or RCP-DEMO-001"
                    value={lookupRef}
                    onChange={(e) => setLookupRef(e.target.value)}
                  />
                  <Button variant="outlined" onClick={handleLookupReceipt}>
                    Lookup
                  </Button>
                </Stack>
                {receipt && (
                  <Box sx={{ mt: 2, p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                    <Divider sx={{ mb: 1 }} />
                    <Typography variant="body2"><strong>Receipt:</strong> {receipt.receiptNumber}</Typography>
                    <Typography variant="body2"><strong>Ref:</strong> {receipt.donationReference}</Typography>
                    <Typography variant="body2"><strong>Status:</strong> {receipt.paymentStatus}</Typography>
                    <Typography variant="body2"><strong>Amount:</strong> ₹{receipt.amount}</Typography>
                    <Typography variant="caption" color="text.secondary">{receipt.disclaimer}</Typography>
                  </Box>
                )}
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}
