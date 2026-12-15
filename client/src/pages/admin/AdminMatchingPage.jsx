import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Stack,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Button,
  Chip,
  Alert,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminMatchingPage() {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [allocModal, setAllocModal] = useState(null);
  const [allocQty, setAllocQty] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/matching/suggestions');
      setSuggestions(data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateAllocation = async () => {
    if (!allocModal) return;
    setError('');
    try {
      await api.post('/admin/allocations', {
        needId: allocModal.need._id,
        resourceId: allocModal.match.resourceId,
        allocatedQuantity: Number(allocQty),
        overrideReason,
        autoApprove: true,
      });
      setMessage(`Allocated ${allocQty} ${allocModal.need.unit} to ${allocModal.need.itemName}.`);
      setAllocModal(null);
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to allocate resource'));
    }
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          Rule-Based Matching &amp; Shortages
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Prototype scoring formula: S = 0.40U + 0.30D + 0.20Q + 0.10F. Recommendations require administrator approval.
        </Typography>
      </Box>

      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}

      {suggestions.length === 0 && !loading ? (
        <Alert severity="info">All open verified needs are currently allocated.</Alert>
      ) : (
        suggestions.map(({ need, topMatches }) => (
          <Card key={need._id}>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                sx={{ mb: 2 }}
              >
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                    <Chip label={need.incidentId?.incidentCode || 'INC'} size="small" />
                    <StatusChip value={need.urgency} />
                    <Chip label={need.category} size="small" variant="outlined" />
                  </Stack>
                  <Typography variant="h6" fontWeight={700}>
                    {need.itemName}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Required: {need.requiredQuantity} {need.unit} · Allocated: {need.allocatedQuantity} ·
                    Unallocated Need: <strong>{need.unallocatedQuantity} {need.unit}</strong>
                  </Typography>
                </Box>
              </Stack>

              {topMatches.length === 0 ? (
                <Alert severity="warning">
                  No compatible unallocated stock available for category {need.category}.
                </Alert>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Candidate Stock</TableCell>
                      <TableCell>Organization</TableCell>
                      <TableCell align="right">Available</TableCell>
                      <TableCell align="right">Suggested Qty</TableCell>
                      <TableCell align="right">Distance</TableCell>
                      <TableCell align="right">Match Score</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {topMatches.map((m) => (
                      <TableRow key={m.resourceId}>
                        <TableCell><strong>{m.itemName}</strong></TableCell>
                        <TableCell>{m.organization || m.providerName}</TableCell>
                        <TableCell align="right">{m.availableQuantity} {m.unit}</TableCell>
                        <TableCell align="right">
                          {m.suggestedQuantity} {m.isPartialMatch ? '(Partial)' : '(Full)'}
                        </TableCell>
                        <TableCell align="right">
                          {m.distanceKm !== null ? `${m.distanceKm} km` : 'N/A'}
                        </TableCell>
                        <TableCell align="right">
                          <Chip label={`${m.matchScore}/100`} size="small" color="primary" />
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="contained"
                            color="secondary"
                            onClick={() => {
                              setAllocModal({ need, match: m });
                              setAllocQty(String(m.suggestedQuantity));
                              setOverrideReason('');
                              setError('');
                            }}
                          >
                            Approve Allocation
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        ))
      )}

      <Dialog open={Boolean(allocModal)} onClose={() => setAllocModal(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Confirm &amp; Approve Allocation</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Need: <strong>{allocModal?.need.itemName}</strong> (Unallocated:{' '}
              {allocModal?.need.unallocatedQuantity} {allocModal?.need.unit})
            </Typography>
            <Typography variant="body2">
              Source: <strong>{allocModal?.match.itemName}</strong> (Available:{' '}
              {allocModal?.match.availableQuantity} {allocModal?.match.unit})
            </Typography>
            <TextField
              label="Allocate Quantity"
              type="number"
              fullWidth
              value={allocQty}
              onChange={(e) => setAllocQty(e.target.value)}
            />
            <TextField
              label="Reason / Override Note (Optional)"
              fullWidth
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAllocModal(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateAllocation}>
            Reserve &amp; Approve
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
