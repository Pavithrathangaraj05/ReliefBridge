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
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  LinearProgress,
} from '@mui/material';
import api from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminVolunteersPage() {
  const [volunteers, setVolunteers] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeVol, setActiveVol] = useState(null);
  const [incidentId, setIncidentId] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('ASSIGNED');

  const load = async () => {
    setLoading(true);
    try {
      const [vRes, iRes] = await Promise.all([
        api.get('/admin/submissions/volunteers?limit=50'),
        api.get('/admin/incidents?limit=50'),
      ]);
      setVolunteers(vRes.data.data || []);
      setIncidents(iRes.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAssign = async () => {
    if (!activeVol) return;
    await api.patch(`/admin/submissions/volunteers/${activeVol._id}/assign`, {
      incidentId: incidentId || null,
      assignmentNotes: notes,
      status,
    });
    setActiveVol(null);
    load();
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          Verified Volunteers
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Government Employees, NCC, NSS, Red Cross, and relief organization volunteers verified via Phone OTP, GPS, and ID proof.
        </Typography>
      </Box>

      {loading && <LinearProgress />}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name &amp; Phone</TableCell>
              <TableCell>Affiliation &amp; Unit</TableCell>
              <TableCell>ID Proof (Masked)</TableCell>
              <TableCell>GPS</TableCell>
              <TableCell>Skills</TableCell>
              <TableCell>Assigned Incident</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {volunteers.map((v) => (
              <TableRow key={v._id}>
                <TableCell>
                  <strong>{v.name}</strong>
                  <Typography variant="caption" display="block" color="text.secondary">
                    {v.contact}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip label={v.affiliationType || 'ORG'} size="small" color="primary" variant="outlined" />
                  <Typography variant="caption" display="block" color="text.secondary">
                    {v.organizationName}
                  </Typography>
                </TableCell>
                <TableCell>
                  {v.idCardType || 'ID'} {v.idCardNumberMasked ? `(${v.idCardNumberMasked})` : ''}
                </TableCell>
                <TableCell>
                  <Chip
                    label={v.gpsEnabled ? 'GPS ON' : 'N/A'}
                    size="small"
                    color={v.gpsEnabled ? 'success' : 'default'}
                  />
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                    {(v.skills || []).map((s) => (
                      <Chip key={s} label={s} size="small" variant="outlined" />
                    ))}
                  </Stack>
                </TableCell>
                <TableCell>{v.assignedIncidentId?.incidentCode || 'Unassigned'}</TableCell>
                <TableCell><StatusChip value={v.status} /></TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      setActiveVol(v);
                      setIncidentId(v.assignedIncidentId?._id || '');
                      setNotes(v.assignmentNotes || '');
                      setStatus(v.status || 'ASSIGNED');
                    }}
                  >
                    Assign
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={Boolean(activeVol)} onClose={() => setActiveVol(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Volunteer — {activeVol?.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Assigned Incident"
              fullWidth
              value={incidentId}
              onChange={(e) => setIncidentId(e.target.value)}
            >
              <MenuItem value="">Unassigned</MenuItem>
              {incidents.map((inc) => (
                <MenuItem key={inc._id} value={inc._id}>
                  {inc.incidentCode} — {inc.title}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Status"
              fullWidth
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <MenuItem value="AVAILABLE">AVAILABLE</MenuItem>
              <MenuItem value="ASSIGNED">ASSIGNED</MenuItem>
              <MenuItem value="INACTIVE">INACTIVE</MenuItem>
            </TextField>
            <TextField
              label="Assignment Notes"
              multiline
              rows={2}
              fullWidth
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setActiveVol(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleAssign}>Save Assignment</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
