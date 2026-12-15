import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  TextField,
  MenuItem,
  Stack,
  Chip,
  LinearProgress,
} from '@mui/material';
import api from '../../services/api';
import StatusChip from '../../components/common/StatusChip';
import EmptyState from '../../components/common/EmptyState';
import IncidentMap from '../../components/maps/IncidentMap';

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');

  const loadIncidents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      if (severity) params.set('severity', severity);
      const { data } = await api.get(`/incidents?${params.toString()}`);
      setIncidents(data.data || []);
    } catch {
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIncidents();
  }, [category, severity]);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          Active Disaster Incidents
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Browse verified incidents, inspect regional shortages, or contribute resources directly.
        </Typography>
      </Box>

      <IncidentMap incidents={incidents} height={280} />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          size="small"
          label="Search by title, code, or district"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadIncidents()}
          sx={{ flex: 1 }}
        />
        <TextField
          select
          size="small"
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">All Categories</MenuItem>
          {['FLOOD', 'EARTHQUAKE', 'CYCLONE', 'LANDSLIDE', 'FIRE', 'DROUGHT', 'OTHER'].map((c) => (
            <MenuItem key={c} value={c}>
              {c}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Severity"
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">All Severities</MenuItem>
          {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((s) => (
            <MenuItem key={s} value={s}>
              {s}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="contained" onClick={loadIncidents}>
          Search
        </Button>
      </Stack>

      {loading && <LinearProgress />}

      {!loading && incidents.length === 0 ? (
        <EmptyState
          title="No matching incidents"
          subtitle="Try clearing filters or search keywords."
        />
      ) : (
        <Grid container spacing={2.5}>
          {incidents.map((inc) => (
            <Grid item xs={12} md={6} key={inc._id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1 }}>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                    <Chip label={inc.incidentCode} size="small" variant="outlined" />
                    <Chip label={inc.category} size="small" />
                    <StatusChip value={inc.severity} />
                    <StatusChip value={inc.status} />
                  </Stack>
                  <Typography variant="h6" fontWeight={700} gutterBottom>
                    {inc.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {inc.description}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {inc.location?.address} · {inc.location?.district}, {inc.location?.state}
                  </Typography>
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2 }}>
                  <Button component={RouterLink} to={`/incidents/${inc._id}`} variant="contained" size="small">
                    View Details
                  </Button>
                  <Button component={RouterLink} to={`/report-need?incidentId=${inc._id}`} size="small">
                    Report Need
                  </Button>
                  <Button
                    component={RouterLink}
                    to={`/contribute-resources?incidentId=${inc._id}`}
                    size="small"
                    color="secondary"
                  >
                    Offer Stock
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
}
