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
  TextField,
  Button,
  Chip,
  LinearProgress,
} from '@mui/material';
import api from '../../services/api';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (entityType) params.set('entityType', entityType);
      if (action) params.set('action', action);
      const { data } = await api.get(`/admin/audit-logs?${params.toString()}`);
      setLogs(data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700}>
          Audit Logs
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Immutable trail of institutional approvals, inventory movements, allocations, deliveries, and authentication events.
        </Typography>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField
          size="small"
          label="Entity Type (e.g. Allocation, Submission)"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
        />
        <TextField
          size="small"
          label="Action keyword"
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
        <Button variant="contained" onClick={load}>Filter</Button>
      </Stack>

      {loading && <LinearProgress />}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Timestamp</TableCell>
              <TableCell>Actor</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Entity</TableCell>
              <TableCell>Reason / Summary</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log._id}>
                <TableCell>{new Date(log.createdAt).toLocaleString()}</TableCell>
                <TableCell><Chip label={log.actorType} size="small" variant="outlined" /></TableCell>
                <TableCell><strong>{log.action}</strong></TableCell>
                <TableCell>{log.entityType}</TableCell>
                <TableCell>
                  {log.reason || (log.after ? JSON.stringify(log.after).slice(0, 120) : '—')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
