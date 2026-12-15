import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Stack,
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
  LinearProgress,
} from '@mui/material';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminDeliveriesPage() {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dispatchTarget, setDispatchTarget] = useState(null);
  const [dispatchedQty, setDispatchedQty] = useState('');
  const [remarks, setRemarks] = useState('');

  const [receiveTarget, setReceiveTarget] = useState(null);
  const [receivedQty, setReceivedQty] = useState('');
  const [confirmedBy, setConfirmedBy] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/deliveries?limit=50');
      setDeliveries(data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDispatch = async () => {
    if (!dispatchTarget) return;
    setError('');
    try {
      await api.patch(`/admin/deliveries/${dispatchTarget._id}/dispatch`, {
        dispatchedQuantity: Number(dispatchedQty),
        remarks,
      });
      setDispatchTarget(null);
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Dispatch update failed'));
    }
  };

  const handleReceive = async () => {
    if (!receiveTarget) return;
    setError('');
    try {
      await api.patch(`/admin/deliveries/${receiveTarget._id}/receive`, {
        receivedQuantity: Number(receivedQty),
        confirmedBy,
        remarks,
      });
      setReceiveTarget(null);
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Receipt confirmation failed'));
    }
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          Delivery &amp; Receipt Tracking
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Record dispatches, verify partial or full receipt quantities, and update remaining shortages.
        </Typography>
      </Box>

      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Allocation</TableCell>
              <TableCell>Need Item</TableCell>
              <TableCell align="right">Dispatched</TableCell>
              <TableCell align="right">Received</TableCell>
              <TableCell>Confirmed By</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {deliveries.map((d) => (
              <TableRow key={d._id}>
                <TableCell><strong>{d.deliveryCode}</strong></TableCell>
                <TableCell>{d.allocationId?.allocationCode}</TableCell>
                <TableCell>{d.allocationId?.needId?.itemName}</TableCell>
                <TableCell align="right">{d.dispatchedQuantity}</TableCell>
                <TableCell align="right"><strong>{d.receivedQuantity}</strong></TableCell>
                <TableCell>{d.confirmedBy || '—'}</TableCell>
                <TableCell><StatusChip value={d.status} /></TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    {d.status === 'PENDING' && (
                      <Button
                        size="small"
                        variant="contained"
                        onClick={() => {
                          setDispatchTarget(d);
                          setDispatchedQty(String(d.allocationId?.allocatedQuantity || 0));
                          setRemarks('');
                        }}
                      >
                        Mark Dispatched
                      </Button>
                    )}
                    {d.status === 'IN_TRANSIT' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="secondary"
                        onClick={() => {
                          setReceiveTarget(d);
                          setReceivedQty(String(d.dispatchedQuantity));
                          setConfirmedBy('');
                          setRemarks('');
                        }}
                      >
                        Confirm Receipt
                      </Button>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={Boolean(dispatchTarget)} onClose={() => setDispatchTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Record Dispatch — {dispatchTarget?.deliveryCode}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Dispatched Quantity"
              type="number"
              fullWidth
              value={dispatchedQty}
              onChange={(e) => setDispatchedQty(e.target.value)}
            />
            <TextField
              label="Dispatch Remarks"
              fullWidth
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDispatchTarget(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleDispatch}>Confirm Dispatch</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(receiveTarget)} onClose={() => setReceiveTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Confirm Delivery Receipt — {receiveTarget?.deliveryCode}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Dispatched Quantity: <strong>{receiveTarget?.dispatchedQuantity}</strong>
            </Typography>
            <TextField
              label="Actual Received Quantity"
              type="number"
              fullWidth
              value={receivedQty}
              onChange={(e) => setReceivedQty(e.target.value)}
            />
            <TextField
              label="Confirmed By (Recipient Name)"
              fullWidth
              required
              value={confirmedBy}
              onChange={(e) => setConfirmedBy(e.target.value)}
            />
            <TextField
              label="Remarks (e.g., partial damage notes)"
              fullWidth
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceiveTarget(null)}>Cancel</Button>
          <Button variant="contained" color="secondary" onClick={handleReceive} disabled={!confirmedBy}>
            Confirm Receipt
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
