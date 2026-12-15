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
  Alert,
  LinearProgress,
  Tabs,
  Tab,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import api, { getApiErrorMessage } from '../../services/api';
import StatusChip from '../../components/common/StatusChip';

export default function AdminInventoryPage() {
  const [tab, setTab] = useState(0);
  const [resources, setResources] = useState([]);
  const [shortages, setShortages] = useState([]);
  const [expiring, setExpiring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [newRes, setNewRes] = useState({
    providerName: '',
    providerContact: '',
    organization: '',
    category: 'WATER',
    itemName: '',
    verifiedQuantity: '100',
    unit: 'cases',
    address: '',
  });

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [delta, setDelta] = useState('0');
  const [reason, setReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [rRes, sRes, eRes] = await Promise.all([
        api.get('/admin/resources?limit=50'),
        api.get('/admin/resources/shortages'),
        api.get('/admin/resources/expiring?days=30'),
      ]);
      setResources(rRes.data.data || []);
      setShortages(sRes.data.data || []);
      setExpiring(eRes.data.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddResource = async () => {
    setError('');
    try {
      await api.post('/admin/resources', {
        providerName: newRes.providerName,
        providerContact: newRes.providerContact,
        organization: newRes.organization,
        category: newRes.category,
        itemName: newRes.itemName,
        verifiedQuantity: Number(newRes.verifiedQuantity),
        unit: newRes.unit,
        location: { address: newRes.address },
      });
      setAddOpen(false);
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add resource'));
    }
  };

  const handleAdjustStock = async () => {
    if (!adjustTarget) return;
    setError('');
    try {
      await api.post(`/admin/resources/${adjustTarget._id}/adjust-stock`, {
        delta: Number(delta),
        reason,
      });
      setAdjustTarget(null);
      setReason('');
      load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to adjust stock'));
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Resource Inventory &amp; Shortages
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Track verified stock, reserved quantities, allocated stock, and net shortages.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>
          Add Stock Directly
        </Button>
      </Stack>

      <Tabs value={tab} onChange={(_e, v) => setTab(v)}>
        <Tab label={`Inventory (${resources.length})`} />
        <Tab label={`Shortages (${shortages.length})`} />
        <Tab label={`Expiring / Expired (${expiring.length})`} />
      </Tabs>

      {loading && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}

      {tab === 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Item</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Provider</TableCell>
                <TableCell align="right">Verified</TableCell>
                <TableCell align="right">Reserved</TableCell>
                <TableCell align="right">Allocated</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {resources.map((r) => (
                <TableRow key={r._id}>
                  <TableCell><strong>{r.itemName}</strong></TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell>{r.organization || r.providerName}</TableCell>
                  <TableCell align="right">{r.verifiedQuantity} {r.unit}</TableCell>
                  <TableCell align="right">{r.reservedQuantity}</TableCell>
                  <TableCell align="right">{r.allocatedQuantity}</TableCell>
                  <TableCell align="right"><strong>{r.availableQuantity}</strong></TableCell>
                  <TableCell><StatusChip value={r.availabilityStatus} /></TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setAdjustTarget(r);
                        setDelta('0');
                        setReason('');
                        setError('');
                      }}
                    >
                      Adjust Stock
                    </Button>
                  </TableCell>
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
                <TableCell>Incident</TableCell>
                <TableCell>Item</TableCell>
                <TableCell>Urgency</TableCell>
                <TableCell align="right">Required</TableCell>
                <TableCell align="right">Received</TableCell>
                <TableCell align="right">Outstanding Shortage</TableCell>
                <TableCell align="right">Category Stock Available</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shortages.map((s) => (
                <TableRow key={s._id}>
                  <TableCell>{s.incidentId?.incidentCode}</TableCell>
                  <TableCell><strong>{s.itemName}</strong> ({s.category})</TableCell>
                  <TableCell><StatusChip value={s.urgency} /></TableCell>
                  <TableCell align="right">{s.requiredQuantity} {s.unit}</TableCell>
                  <TableCell align="right">{s.receivedQuantity}</TableCell>
                  <TableCell align="right"><strong>{s.outstandingQuantity}</strong></TableCell>
                  <TableCell align="right">{s.categoryAvailableStock}</TableCell>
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
                <TableCell>Item</TableCell>
                <TableCell>Available</TableCell>
                <TableCell>Expiry Date</TableCell>
                <TableCell>State</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {expiring.map((r) => (
                <TableRow key={r._id}>
                  <TableCell>{r.itemName}</TableCell>
                  <TableCell>{r.availableQuantity} {r.unit}</TableCell>
                  <TableCell>{new Date(r.expiryDate).toLocaleDateString()}</TableCell>
                  <TableCell><StatusChip value={r.isExpired ? 'EXPIRED' : 'MONITORING'} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Institutional Stock Directly</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Item Name" fullWidth value={newRes.itemName} onChange={(e) => setNewRes({ ...newRes, itemName: e.target.value })} />
            <Stack direction="row" spacing={2}>
              <TextField select label="Category" fullWidth value={newRes.category} onChange={(e) => setNewRes({ ...newRes, category: e.target.value })}>
                {['WATER', 'FOOD', 'MEDICAL', 'SHELTER', 'HYGIENE', 'OTHER'].map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
              <TextField label="Quantity" type="number" fullWidth value={newRes.verifiedQuantity} onChange={(e) => setNewRes({ ...newRes, verifiedQuantity: e.target.value })} />
              <TextField label="Unit" fullWidth value={newRes.unit} onChange={(e) => setNewRes({ ...newRes, unit: e.target.value })} />
            </Stack>
            <TextField label="Provider Name" fullWidth value={newRes.providerName} onChange={(e) => setNewRes({ ...newRes, providerName: e.target.value })} />
            <TextField label="Provider Contact" fullWidth value={newRes.providerContact} onChange={(e) => setNewRes({ ...newRes, providerContact: e.target.value })} />
            <TextField label="Organization" fullWidth value={newRes.organization} onChange={(e) => setNewRes({ ...newRes, organization: e.target.value })} />
            <TextField label="Depot Address" fullWidth value={newRes.address} onChange={(e) => setNewRes({ ...newRes, address: e.target.value })} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAddResource}>Add Resource</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(adjustTarget)} onClose={() => setAdjustTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Adjust Stock — {adjustTarget?.itemName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Current Verified: {adjustTarget?.verifiedQuantity} · Available: {adjustTarget?.availableQuantity}
            </Typography>
            <TextField
              label="Delta (+/- quantity)"
              type="number"
              fullWidth
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
            />
            <TextField
              label="Adjustment Reason (Audited)"
              fullWidth
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAdjustTarget(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleAdjustStock}>Apply Adjustment</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
