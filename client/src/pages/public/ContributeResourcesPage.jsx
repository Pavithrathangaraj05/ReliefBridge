import React, { useEffect, useState } from 'react';
import { useSearchParams, Link as RouterLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Box,
  Typography,
  Card,
  CardContent,
  TextField,
  MenuItem,
  Button,
  Stack,
  Alert,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import api, { getApiErrorMessage } from '../../services/api';
import OtpVerificationStep from '../../components/common/OtpVerificationStep';

const schema = z.object({
  incidentId: z.string().optional(),
  contributorName: z.string().min(2, 'Contributor name is required'),
  organization: z.string().optional(),
  category: z.string().min(2, 'Category is required'),
  title: z.string().min(2, 'Resource item name is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  unit: z.string().min(1, 'Unit is required'),
  condition: z.string().min(1),
  address: z.string().min(3, 'Pickup location is required'),
  description: z.string().optional(),
  transportAvailable: z.boolean().optional(),
});

export default function ContributeResourcesPage() {
  const [searchParams] = useSearchParams();
  const [incidents, setIncidents] = useState([]);
  const [verifiedOtp, setVerifiedOtp] = useState(null);
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdSubmission, setCreatedSubmission] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      incidentId: searchParams.get('incidentId') || '',
      category: 'WATER',
      unit: 'cases',
      condition: 'NEW',
      transportAvailable: false,
    },
  });

  useEffect(() => {
    api.get('/incidents?limit=50').then((res) => setIncidents(res.data.data || [])).catch(() => {});
  }, []);

  const onSubmit = async (values) => {
    if (!verifiedOtp) {
      setError('Please verify your email or phone via OTP before submitting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        incidentId: values.incidentId || null,
        contributor: {
          name: values.contributorName,
          organization: values.organization || '',
        },
        details: {
          category: values.category,
          title: values.title,
          quantity: Number(values.quantity),
          unit: values.unit,
          condition: values.condition,
          transportAvailable: Boolean(values.transportAvailable),
          description: values.description || '',
        },
        location: {
          address: values.address,
        },
      };

      const { data } = await api.post('/submissions/resources', payload, {
        headers: { 'x-otp-token': verifiedOtp.verificationToken },
      });

      const submission = data.data;
      if (files.length > 0) {
        const fd = new FormData();
        files.forEach((f) => fd.append('files', f));
        await api.post(`/submissions/${submission._id}/evidence`, fd);
      }

      setCreatedSubmission(submission);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to submit resource offer'));
    } finally {
      setSubmitting(false);
    }
  };

  if (createdSubmission) {
    return (
      <Card sx={{ maxWidth: 680, mx: 'auto' }}>
        <CardContent sx={{ p: 4, textAlign: 'center' }}>
          <CheckCircleIcon color="success" sx={{ fontSize: 52, mb: 1 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Resource Offer Submitted
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Reference Number: <strong>{createdSubmission.referenceCode}</strong>
          </Typography>
          <Alert severity="info" sx={{ textAlign: 'left', mb: 3 }}>
            Resource offers do not require any payment workflow. Once an administrator verifies your
            inventory details, stock becomes available for matching and dispatch.
          </Alert>
          <Stack direction="row" spacing={2} justifyContent="center">
            <Button component={RouterLink} to={`/track?ref=${createdSubmission.referenceCode}`} variant="contained">
              Track Offer Status
            </Button>
            <Button onClick={() => window.location.reload()} variant="outlined">
              Offer More Resources
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box maxWidth={820} mx="auto">
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Contribute Physical Resources
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Suppliers, NGOs, and community members can offer verified food, water, medical, or shelter stock.
      </Typography>

      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2.5}>
              {error && <Alert severity="error">{error}</Alert>}

              <TextField
                select
                label="Target Incident (Optional — leave blank for general pool)"
                fullWidth
                defaultValue={searchParams.get('incidentId') || ''}
                {...register('incidentId')}
              >
                <MenuItem value="">Incident-independent general relief pool</MenuItem>
                {incidents.map((inc) => (
                  <MenuItem key={inc._id} value={inc._id}>
                    {inc.incidentCode} — {inc.title}
                  </MenuItem>
                ))}
              </TextField>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <TextField select label="Category" fullWidth defaultValue="WATER" {...register('category')}>
                  {['WATER', 'FOOD', 'MEDICAL', 'SHELTER', 'HYGIENE', 'OTHER'].map((c) => (
                    <MenuItem key={c} value={c}>{c}</MenuItem>
                  ))}
                </TextField>
                <TextField select label="Condition" fullWidth defaultValue="NEW" {...register('condition')}>
                  {['NEW', 'SEALED', 'GOOD_USED'].map((c) => (
                    <MenuItem key={c} value={c}>{c}</MenuItem>
                  ))}
                </TextField>
              </Box>

              <TextField
                label="Resource Name (e.g., Packaged Drinking Water)"
                fullWidth
                {...register('title')}
                error={Boolean(errors.title)}
                helperText={errors.title?.message}
              />

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <TextField
                  label="Offered Quantity"
                  type="number"
                  fullWidth
                  {...register('quantity')}
                  error={Boolean(errors.quantity)}
                  helperText={errors.quantity?.message}
                />
                <TextField
                  label="Unit (e.g., cases, packets, kits)"
                  fullWidth
                  {...register('unit')}
                  error={Boolean(errors.unit)}
                  helperText={errors.unit?.message}
                />
              </Box>

              <TextField
                label="Pickup Warehouse / Depot Address"
                fullWidth
                {...register('address')}
                error={Boolean(errors.address)}
                helperText={errors.address?.message}
              />

              <FormControlLabel
                control={<Checkbox {...register('transportAvailable')} />}
                label="Contributor can provide transport / delivery to relief camp"
              />

              <TextField
                label="Notes / Availability Dates (Optional)"
                multiline
                rows={2}
                fullWidth
                {...register('description')}
              />

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 2,
                }}
              >
                <TextField
                  label="Contact Person Name"
                  fullWidth
                  {...register('contributorName')}
                  error={Boolean(errors.contributorName)}
                  helperText={errors.contributorName?.message}
                />
                <TextField
                  label="NGO / Supplier Organization (Optional)"
                  fullWidth
                  {...register('organization')}
                />
              </Box>

              <Box>
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 0.5 }}>
                  Optional Stock Photo / Packing List (JPEG, PNG, WebP, PDF)
                </Typography>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                />
              </Box>

              <OtpVerificationStep purpose="resource_submission" onVerified={setVerifiedOtp} />

              <Button
                type="submit"
                variant="contained"
                color="secondary"
                size="large"
                disabled={submitting || !verifiedOtp}
              >
                {submitting ? 'Submitting Offer...' : 'Submit Resource Offer'}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}
