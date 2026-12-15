import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Stack,
  Tabs,
  Tab,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  LinearProgress,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import api from '../../services/api';

export default function AdminAnalyticsPage() {
  const [tab, setTab] = useState(0);
  const [incidentsReport, setIncidentsReport] = useState([]);
  const [resourcesReport, setResourcesReport] = useState([]);
  const [fulfilmentReport, setFulfilmentReport] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/reports/incidents'),
      api.get('/admin/reports/resources'),
      api.get('/admin/reports/fulfilment'),
    ])
      .then(([i, r, f]) => {
        setIncidentsReport(i.data.data || []);
        setResourcesReport(r.data.data || []);
        setFulfilmentReport(f.data.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = async (endpoint, filename) => {
    const res = await api.get(`${endpoint}?format=csv`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const currentEndpoint =
    tab === 0
      ? ['/admin/reports/incidents', 'incidents-report.csv']
      : tab === 1
      ? ['/admin/reports/resources', 'resources-report.csv']
      : ['/admin/reports/fulfilment', 'fulfilment-report.csv'];

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Reports &amp; Analytics
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Operational incident, inventory utilization, and fulfilment reports with CSV export.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={() => exportCsv(currentEndpoint[0], currentEndpoint[1])}
        >
          Export CSV
        </Button>
      </Stack>

      <Tabs value={tab} onChange={(_e, v) => setTab(v)}>
        <Tab label="Incident Report" />
        <Tab label="Resource Utilization" />
        <Tab label="Fulfilment Report" />
      </Tabs>

      {loading && <LinearProgress />}

      {tab === 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell>
                <TableCell>Title</TableCell>
                <TableCell>Severity</TableCell>
                <TableCell align="right">Needs</TableCell>
                <TableCell align="right">Required</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Fulfilment %</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {incidentsReport.map((r) => (
                <TableRow key={r.incidentCode}>
                  <TableCell><strong>{r.incidentCode}</strong></TableCell>
                  <TableCell>{r.title}</TableCell>
                  <TableCell>{r.severity}</TableCell>
                  <TableCell align="right">{r.needCount}</TableCell>
                  <TableCell align="right">{r.totalRequired}</TableCell>
                  <TableCell align="right">{r.totalReceived}</TableCell>
                  <TableCell align="right">{r.fulfilmentPercent}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {tab === 1 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Provider</TableCell>
                <TableCell align="right">Verified</TableCell>
                <TableCell align="right">Allocated</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Available</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {resourcesReport.map((r, i) => (
                <TableRow key={i}>
                  <TableCell><strong>{r.itemName}</strong></TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell>{r.organization || r.providerName}</TableCell>
                  <TableCell align="right">{r.verifiedQuantity} {r.unit}</TableCell>
                  <TableCell align="right">{r.allocatedQuantity}</TableCell>
                  <TableCell align="right">{r.receivedQuantity}</TableCell>
                  <TableCell align="right">{r.availableQuantity}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {tab === 2 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Incident</TableCell>
                <TableCell>Need Item</TableCell>
                <TableCell>Urgency</TableCell>
                <TableCell align="right">Required</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Outstanding</TableCell>
                <TableCell align="right">Fulfilment %</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {fulfilmentReport.map((r, i) => (
                <TableRow key={i}>
                  <TableCell>{r.incidentCode}</TableCell>
                  <TableCell><strong>{r.itemName}</strong></TableCell>
                  <TableCell>{r.urgency}</TableCell>
                  <TableCell align="right">{r.requiredQuantity} {r.unit}</TableCell>
                  <TableCell align="right">{r.receivedQuantity}</TableCell>
                  <TableCell align="right">{r.outstandingQuantity}</TableCell>
                  <TableCell align="right">{r.fulfilmentPercentage}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
}
