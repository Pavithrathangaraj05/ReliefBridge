import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  LinearProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminIncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'FLOOD',
    severity: 'HIGH',
    district: '',
    state: '',
    address: '',
    lng: '76.2673',
    lat: '9.9312',
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/incidents?limit=50');
      setIncidents(data.data || []);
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
      await api.post('/admin/incidents', {
        title: form.title,
        description: form.description,
        category: form.category,
        severity: form.severity,
        location: {
          address: form.address,
          district: form.district,
          state: form.state,
          coordinates: {
            type: 'Point',
            coordinates: [Number(form.lng) || 0, Number(form.lat) || 0],
          },
        },
      });
      setOpen(false);
      setForm({ ...form, title: '', description: '' });
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create incident'));
    }
  };

  const handlePublish = async (id) => {
    await api.post(`/admin/incidents/${id}/publish`);
    load();
  };

  const handleArchive = async (id) => {
    await api.delete(`/admin/incidents/${id}`);
    load();
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Incident Management
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Create, publish, monitor, and archive disaster coordination incidents.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>
          Create Incident
        </Button>
      </Stack>

      {loading && <LinearProgress />}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Severity</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Location</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {incidents.map((inc) => (
              <TableRow key={inc._id}>
                <TableCell><strong>{inc.incidentCode}</strong></TableCell>
                <TableCell>{inc.title}</TableCell>
                <TableCell>{inc.category}</TableCell>
                <TableCell><StatusChip value={inc.severity} /></TableCell>
                <TableCell><StatusChip value={inc.status} /></TableCell>
                <TableCell>{inc.location?.district}, {inc.location?.state}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    {inc.status === 'DRAFT' && (
                      <Button size="small" variant="contained" color="secondary" onClick={() => handlePublish(inc._id)}>
                        Publish
                      </Button>
                    )}
                    {inc.status !== 'ARCHIVED' && (
                      <Button size="small" color="error" onClick={() => handleArchive(inc._id)}>
                        {inc.status === 'DRAFT' ? 'Delete' : 'Archive'}
                      </Button>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Incident (Simulated)</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Incident Title"
              fullWidth
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <Stack direction="row" spacing={2}>
              <TextField
                select
                label="Category"
                fullWidth
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {['FLOOD', 'EARTHQUAKE', 'CYCLONE', 'LANDSLIDE', 'FIRE', 'DROUGHT', 'OTHER'].map((c) => (
                  <MenuItem key={c} value={c}>{c}</MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Severity"
                fullWidth
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => (
                  <MenuItem key={s} value={s}>{s}</MenuItem>
                ))}
              </TextField>
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField
                label="District"
                fullWidth
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
              />
              <TextField
                label="State"
                fullWidth
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </Stack>
            <TextField
              label="Address / Hub"
              fullWidth
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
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
          <Button variant="contained" onClick={handleCreate}>Create Draft</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
