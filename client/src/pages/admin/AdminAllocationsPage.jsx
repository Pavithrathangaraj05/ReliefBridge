import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  LinearProgress,
  Alert,
} from '@mui/material';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';
import ConfirmDialog from '../../components/common/ConfirmDialog';

export default function AdminAllocationsPage() {
  const navigate = useNavigate();
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/allocations?limit=50');
      setAllocations(data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApprove = async (id) => {
    setError('');
    try {
      await api.patch(`/admin/allocations/${id}/approve`);
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Approval failed'));
    }
  };

  const handleScheduleDelivery = async (allocationId) => {
    setError('');
    try {
      await api.post('/admin/deliveries', { allocationId });
      navigate('/admin/deliveries');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not schedule delivery'));
    }
  };

  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    await api.patch(`/admin/allocations/${cancelTarget._id}/cancel`, {
      reason: 'Cancelled by coordinator',
    });
    setCancelTarget(null);
    load();
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          Resource Allocations
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Approve stock reservations, create dispatch deliveries, or cancel unshipped allocations.
        </Typography>
      </Box>

      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Incident</TableCell>
              <TableCell>Need</TableCell>
              <TableCell>Resource Provider</TableCell>
              <TableCell align="right">Quantity</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {allocations.map((a) => (
              <TableRow key={a._id}>
                <TableCell><strong>{a.allocationCode}</strong></TableCell>
                <TableCell>{a.incidentId?.incidentCode}</TableCell>
                <TableCell>{a.needId?.itemName}</TableCell>
                <TableCell>{a.resourceId?.organization || a.resourceId?.providerName}</TableCell>
                <TableCell align="right">{a.allocatedQuantity} {a.needId?.unit}</TableCell>
                <TableCell><StatusChip value={a.status} /></TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    {a.status === 'PROPOSED' && (
                      <Button size="small" variant="contained" onClick={() => handleApprove(a._id)}>
                        Approve
                      </Button>
                    )}
                    {a.status === 'APPROVED' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="secondary"
                        onClick={() => handleScheduleDelivery(a._id)}
                      >
                        Create Delivery
                      </Button>
                    )}
                    {['PROPOSED', 'APPROVED'].includes(a.status) && (
                      <Button size="small" color="error" onClick={() => setCancelTarget(a)}>
                        Cancel
                      </Button>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Allocation"
        message={`Release reserved/allocated stock for ${cancelTarget?.allocationCode}?`}
        confirmText="Cancel Allocation"
        confirmColor="error"
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleCancelConfirm}
      />
    </Stack>
  );
}
