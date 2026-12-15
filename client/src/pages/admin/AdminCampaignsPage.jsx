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
  MenuItem,
  LinearProgress,
  Alert,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminCampaignsPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    incidentId: '',
    title: '',
    description: '',
    targetAmount: '100000',
    status: 'ACTIVE',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [cRes, iRes] = await Promise.all([
        api.get('/admin/campaigns?limit=50'),
        api.get('/admin/incidents?limit=50'),
      ]);
      setCampaigns(cRes.data.data || []);
      setIncidents(iRes.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async () => {
    setError('');
    try {
      await api.post('/admin/campaigns', {
        ...form,
        targetAmount: Number(form.targetAmount),
      });
      setOpen(false);
      setForm({ incidentId: '', title: '', description: '', targetAmount: '100000', status: 'ACTIVE' });
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create campaign'));
    }
  };

  const toggleStatus = async (c, nextStatus) => {
    await api.patch(`/admin/campaigns/${c._id}`, { status: nextStatus });
    load();
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Fundraising Campaigns (Simulated Test Mode)
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage test-mode campaigns linked to verified incidents.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>
          New Campaign
        </Button>
      </Stack>

      {loading && <LinearProgress />}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Title</TableCell>
              <TableCell>Incident</TableCell>
              <TableCell align="right">Target</TableCell>
              <TableCell align="right">Captured</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {campaigns.map((c) => (
              <TableRow key={c._id}>
                <TableCell><strong>{c.title}</strong></TableCell>
                <TableCell>{c.incidentId?.incidentCode}</TableCell>
                <TableCell align="right">₹{Number(c.targetAmount).toLocaleString('en-IN')}</TableCell>
                <TableCell align="right">₹{Number(c.raisedAmount || 0).toLocaleString('en-IN')}</TableCell>
                <TableCell><StatusChip value={c.status} /></TableCell>
                <TableCell align="right">
                  {c.status === 'ACTIVE' ? (
                    <Button size="small" onClick={() => toggleStatus(c, 'PAUSED')}>Pause</Button>
                  ) : (
                    <Button size="small" onClick={() => toggleStatus(c, 'ACTIVE')}>Activate</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Test-Mode Campaign</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              select
              label="Incident"
              fullWidth
              value={form.incidentId}
              onChange={(e) => setForm({ ...form, incidentId: e.target.value })}
            >
              {incidents.map((inc) => (
                <MenuItem key={inc._id} value={inc._id}>
                  {inc.incidentCode} — {inc.title}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Campaign Title"
              fullWidth
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <TextField
              label="Target Amount (INR)"
              type="number"
              fullWidth
              value={form.targetAmount}
              onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
            />
            <TextField
              label="Description"
              multiline
              rows={3}
              fullWidth
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Create Campaign</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
