import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Stack,
  TextField,
  MenuItem,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  LinearProgress,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminReviewQueuePage({
  defaultType = '',
  onlyCorrections = false,
  pageTitle = 'Submission Verification Queue',
}) {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(onlyCorrections ? '' : '');
  const [typeFilter, setTypeFilter] = useState(defaultType);
  const [selectedIds, setSelectedIds] = useState([]);

  const [activeSub, setActiveSub] = useState(null);
  const [decision, setDecision] = useState('VERIFIED');
  const [remarks, setRemarks] = useState('');
  const [verifyOrg, setVerifyOrg] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    setTypeFilter(defaultType);
  }, [defaultType]);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (typeFilter) params.set('submissionType', typeFilter);
      if (statusFilter) params.set('verificationStatus', statusFilter);
      if (onlyCorrections) params.set('hasCorrections', 'true');
      if (search) params.set('search', search);
      const { data } = await api.get(`/admin/submissions?${params.toString()}`);
      setSubmissions(data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [typeFilter, statusFilter, onlyCorrections]);

  const handleReviewSubmit = async () => {
    if (!activeSub) return;
    setActionError('');
    try {
      await api.patch(`/admin/submissions/${activeSub._id}/review`, {
        decision,
        remarks,
        verifyOrganization: verifyOrg,
      });
      setActiveSub(null);
      setRemarks('');
      load();
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Review failed'));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    await api.post('/admin/submissions/bulk-review', {
      ids: selectedIds,
      decision: 'UNDER_REVIEW',
      remarks: 'Bulk moved to review',
    });
    setSelectedIds([]);
    load();
  };

  const handleMarkOutdated = async (id) => {
    await api.patch(`/admin/submissions/${id}/mark-outdated`, { remarks: 'Marked stale by coordinator' });
    load();
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          {pageTitle}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Review OTP-verified submissions, inspect duplicate flags &amp; evidence, and promote verified records to official inventory or needs.
        </Typography>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField
          size="small"
          label="Search reference, contributor, title"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
          sx={{ flex: 1 }}
        />
        {!defaultType && (
          <TextField
            select
            size="small"
            label="Type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="">All Types</MenuItem>
            {['NEED', 'RESOURCE', 'GROUND_REPORT', 'VOLUNTEER'].map((t) => (
              <MenuItem key={t} value={t}>{t}</MenuItem>
            ))}
          </TextField>
        )}
        <TextField
          select
          size="small"
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="">All Statuses</MenuItem>
          {['PENDING', 'UNDER_REVIEW', 'NEEDS_CLARIFICATION', 'VERIFIED', 'REJECTED', 'OUTDATED'].map(
            (s) => (
              <MenuItem key={s} value={s}>{s}</MenuItem>
            )
          )}
        </TextField>
        <Button variant="contained" onClick={load}>
          Filter
        </Button>
        {selectedIds.length > 0 && (
          <Button variant="outlined" onClick={handleBulkApprove}>
            Mark {selectedIds.length} Under Review
          </Button>
        )}
      </Stack>

      {loading && <LinearProgress />}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox" />
              <TableCell>Reference</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Item / Title</TableCell>
              <TableCell>Contributor</TableCell>
              <TableCell>Qty</TableCell>
              <TableCell>Flags</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {submissions.map((sub) => (
              <TableRow key={sub._id}>
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={selectedIds.includes(sub._id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, sub._id] : prev.filter((x) => x !== sub._id)
                      )
                    }
                  />
                </TableCell>
                <TableCell><strong>{sub.referenceCode}</strong></TableCell>
                <TableCell><Chip label={sub.submissionType} size="small" /></TableCell>
                <TableCell>
                  {sub.details?.title}
                  <Typography variant="caption" display="block" color="text.secondary">
                    {sub.incidentId?.incidentCode || 'General Pool'} · {sub.details?.category}
                  </Typography>
                </TableCell>
                <TableCell>
                  {sub.contributor?.name}
                  <Typography variant="caption" display="block" color="text.secondary">
                    {sub.contributor?.contact}
                  </Typography>
                </TableCell>
                <TableCell>
                  {sub.details?.quantity ? `${sub.details.quantity} ${sub.details.unit}` : '—'}
                </TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.5}>
                    {sub.isDuplicateFlagged && <Chip label="Duplicate?" size="small" color="warning" />}
                    {sub.corrections?.length > 0 && (
                      <Chip label={`${sub.corrections.length} Correction`} size="small" color="error" />
                    )}
                    {sub.evidence?.length > 0 && (
                      <Chip label={`${sub.evidence.length} File(s)`} size="small" variant="outlined" />
                    )}
                  </Stack>
                </TableCell>
                <TableCell><StatusChip value={sub.verificationStatus} /></TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => {
                        setActiveSub(sub);
                        setDecision('VERIFIED');
                        setRemarks(sub.verificationNotes || '');
                        setActionError('');
                      }}
                    >
                      Review
                    </Button>
                    {sub.verificationStatus !== 'OUTDATED' && (
                      <Button size="small" color="inherit" onClick={() => handleMarkOutdated(sub._id)}>
                        Outdated
                      </Button>
                    )}
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={Boolean(activeSub)} onClose={() => setActiveSub(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Review Submission — {activeSub?.referenceCode}</DialogTitle>
        <DialogContent>
          {activeSub && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              {actionError && <Alert severity="error">{actionError}</Alert>}
              <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: 2 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                  {activeSub.details?.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {activeSub.details?.description || 'No additional description provided.'}
                </Typography>
                <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                  Contributor: {activeSub.contributor?.name} ({activeSub.contributor?.contact}) · Org:{' '}
                  {activeSub.contributor?.organization || 'None'}
                </Typography>
                <Typography variant="caption" display="block">
                  Location: {activeSub.location?.address}{' '}
                  {activeSub.location?.coordinates?.coordinates
                    ? `(GPS: ${activeSub.location.coordinates.coordinates[1]}, ${activeSub.location.coordinates.coordinates[0]})`
                    : ''}
                </Typography>
                {activeSub.submissionType === 'VOLUNTEER' && (
                  <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                    Affiliation: <strong>{activeSub.details?.affiliationType}</strong> · ID:{' '}
                    {activeSub.details?.idCardType} ({activeSub.details?.idCardNumberMasked || 'N/A'}) ·
                    GPS Enabled: {activeSub.details?.gpsEnabled ? 'Yes' : 'No'}
                  </Typography>
                )}
                {activeSub.evidence?.length > 0 && (
                  <Box sx={{ mt: 1 }}>
                    <Typography variant="caption" fontWeight={700} display="block">
                      Uploaded Evidence / ID Proof ({activeSub.evidence.length}):
                    </Typography>
                    {activeSub.evidence.map((ev, idx) => (
                      <Typography key={idx} variant="caption" display="block" color="primary">
                        • {ev.originalName || ev.url} ({ev.fileType})
                      </Typography>
                    ))}
                  </Box>
                )}
              </Box>

              {activeSub.corrections?.length > 0 && (
                <Alert severity="warning">
                  <strong>Public Correction Reports:</strong>
                  {activeSub.corrections.map((c) => (
                    <div key={c._id}>• {c.reason} ({c.status})</div>
                  ))}
                </Alert>
              )}

              <TextField
                select
                label="Review Decision"
                fullWidth
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
              >
                <MenuItem value="VERIFIED">VERIFIED (Approve into official records)</MenuItem>
                <MenuItem value="UNDER_REVIEW">UNDER_REVIEW</MenuItem>
                <MenuItem value="NEEDS_CLARIFICATION">NEEDS_CLARIFICATION</MenuItem>
                <MenuItem value="REJECTED">REJECTED</MenuItem>
              </TextField>

              {activeSub.submissionType === 'RESOURCE' && decision === 'VERIFIED' && (
                <FormControlLabel
                  control={
                    <Checkbox checked={verifyOrg} onChange={(e) => setVerifyOrg(e.target.checked)} />
                  }
                  label="Mark supplier/NGO organization as verified"
                />
              )}

              <TextField
                label="Coordinator Remarks"
                multiline
                rows={3}
                fullWidth
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setActiveSub(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleReviewSubmit}>
            Save Decision
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
