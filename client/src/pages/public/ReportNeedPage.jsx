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
  Divider,
  Chip,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import api, { getApiErrorMessage } from '../../services/api';
import OtpVerificationStep from '../../components/common/OtpVerificationStep';

const CATEGORY_UNIT_DEFAULTS = {
  WATER: 'cases',
  FOOD: 'kits',
  MEDICAL: 'kits',
  SHELTER: 'sheets',
  HYGIENE: 'packs',
  OTHER: 'units',
};

const schema = z.object({
  incidentId: z.string().min(12, 'Please select an active incident'),
  category: z.string().min(2, 'Category is required'),
  urgency: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  title: z.string().min(2, 'Item name is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  unit: z.string().min(1, 'Unit is required'),
  description: z.string().optional(),
  address: z.string().min(3, 'Location address is required'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  contributorName: z.string().min(2, 'Full name is required'),
  organization: z.string().optional(),
});

export default function ReportNeedPage() {
  const [searchParams] = useSearchParams();
  const [incidents, setIncidents] = useState([]);
  const [verifiedOtp, setVerifiedOtp] = useState(null);
  const [files, setFiles] = useState([]);
  const [gpsStatus, setGpsStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdSubmission, setCreatedSubmission] = useState(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      incidentId: searchParams.get('incidentId') || '',
      category: 'WATER',
      unit: 'cases',
      urgency: 'HIGH',
      latitude: 9.9312,
      longitude: 76.2673,
    },
  });

  const selectedCategory = watch('category');
  const latVal = watch('latitude');
  const lngVal = watch('longitude');

  useEffect(() => {
    api.get('/incidents?limit=50').then((res) => setIncidents(res.data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (CATEGORY_UNIT_DEFAULTS[selectedCategory]) {
      setValue('unit', CATEGORY_UNIT_DEFAULTS[selectedCategory]);
    }
  }, [selectedCategory, setValue]);

  const handleCaptureGps = () => {
    setGpsStatus('');
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported by this browser. Enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('latitude', Number(pos.coords.latitude.toFixed(6)));
        setValue('longitude', Number(pos.coords.longitude.toFixed(6)));
        setGpsStatus('GPS coordinates captured from device.');
      },
      () => {
        setGpsStatus('Location permission denied. You may adjust Latitude/Longitude manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const onSubmit = async (values) => {
    if (!verifiedOtp) {
      setError('Please complete OTP contact verification before submitting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        incidentId: values.incidentId,
        contributor: {
          name: values.contributorName,
          organization: values.organization || '',
        },
        details: {
          category: values.category,
          title: values.title,
          quantity: Number(values.quantity),
          unit: values.unit,
          urgency: values.urgency,
          description: values.description || '',
        },
        location: {
          address: values.address,
          coordinates: {
            type: 'Point',
            coordinates: [Number(values.longitude), Number(values.latitude)],
          },
        },
      };

      const { data } = await api.post('/submissions/needs', payload, {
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
      setError(getApiErrorMessage(err, 'Failed to submit need report'));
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
            Need Report Received
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Reference Number: <strong>{createdSubmission.referenceCode}</strong>
          </Typography>
          <Alert severity="info" sx={{ textAlign: 'left', mb: 3 }}>
            Save this reference number. An institutional coordinator will review and verify your need
            before adding it to official shortages and allocation matching.
          </Alert>
          <Stack direction="row" spacing={2} justifyContent="center">
            <Button component={RouterLink} to={`/track?ref=${createdSubmission.referenceCode}`} variant="contained">
              Track Submission
            </Button>
            <Button onClick={() => window.location.reload()} variant="outlined">
              Submit Another Need
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box maxWidth={860} mx="auto">
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Report a Disaster-Related Need
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Fields marked with <strong>*</strong> are mandatory. Verified needs enter institutional matching and allocation.
      </Typography>

      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={3}>
              {error && <Alert severity="error">{error}</Alert>}

              {/* Step 1: Incident & Relief Item Details */}
              <Box>
                <Typography variant="subtitle1" fontWeight={700} color="primary" gutterBottom>
                  1. Incident &amp; Relief Requirement
                </Typography>
                <Stack spacing={2}>
                  <TextField
                    select
                    required
                    label="Active Incident"
                    fullWidth
                    defaultValue={searchParams.get('incidentId') || ''}
                    {...register('incidentId')}
                    error={Boolean(errors.incidentId)}
                    helperText={errors.incidentId?.message}
                  >
                    <MenuItem value="">Select an incident...</MenuItem>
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
                    <TextField
                      select
                      required
                      label="Resource Category"
                      fullWidth
                      defaultValue="WATER"
                      {...register('category')}
                    >
                      {['WATER', 'FOOD', 'MEDICAL', 'SHELTER', 'HYGIENE', 'OTHER'].map((c) => (
                        <MenuItem key={c} value={c}>{c}</MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      required
                      label="Urgency"
                      fullWidth
                      defaultValue="HIGH"
                      {...register('urgency')}
                    >
                      {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((u) => (
                        <MenuItem key={u} value={u}>{u}</MenuItem>
                      ))}
                    </TextField>
                  </Box>

                  <TextField
                    required
                    label="Item Name (e.g., Clean Drinking Water Cases / Dry Rations)"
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
                      required
                      label="Required Quantity"
                      type="number"
                      fullWidth
                      {...register('quantity')}
                      error={Boolean(errors.quantity)}
                      helperText={errors.quantity?.message}
                    />
                    <TextField
                      required
                      label="Unit (e.g., cases, kits, packs)"
                      fullWidth
                      {...register('unit')}
                      error={Boolean(errors.unit)}
                      helperText={errors.unit?.message}
                    />
                  </Box>

                  <TextField
                    label="Situation Description (Optional)"
                    multiline
                    rows={2}
                    fullWidth
                    {...register('description')}
                  />
                </Stack>
              </Box>

              <Divider />

              {/* Step 2: Location & GPS Coordinates */}
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle1" fontWeight={700} color="primary">
                    2. Delivery Location &amp; GPS Coordinates
                  </Typography>
                  <Button
                    type="button"
                    size="small"
                    variant="outlined"
                    startIcon={<MyLocationIcon />}
                    onClick={handleCaptureGps}
                  >
                    Capture GPS Location
                  </Button>
                </Stack>

                <Stack spacing={2}>
                  {gpsStatus && <Alert severity="info">{gpsStatus}</Alert>}

                  <TextField
                    required
                    label="Delivery / Relief Camp Address"
                    fullWidth
                    {...register('address')}
                    error={Boolean(errors.address)}
                    helperText={errors.address?.message}
                  />

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 2,
                    }}
                  >
                    <TextField
                      required
                      label="GPS Latitude"
                      type="number"
                      inputProps={{ step: 'any' }}
                      fullWidth
                      {...register('latitude')}
                      error={Boolean(errors.latitude)}
                      helperText={errors.latitude?.message}
                    />
                    <TextField
                      required
                      label="GPS Longitude"
                      type="number"
                      inputProps={{ step: 'any' }}
                      fullWidth
                      {...register('longitude')}
                      error={Boolean(errors.longitude)}
                      helperText={errors.longitude?.message}
                    />
                  </Box>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Active Coordinates: [${Number(latVal || 0).toFixed(4)}, ${Number(lngVal || 0).toFixed(4)}] (used for distance-based resource matching)`}
                    sx={{ alignSelf: 'flex-start' }}
                  />
                </Stack>
              </Box>

              <Divider />

              {/* Step 3: Contributor, Evidence & OTP */}
              <Box>
                <Typography variant="subtitle1" fontWeight={700} color="primary" gutterBottom>
                  3. Contributor Details &amp; Contact Verification
                </Typography>
                <Stack spacing={2}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 2,
                    }}
                  >
                    <TextField
                      required
                      label="Your Full Name"
                      fullWidth
                      {...register('contributorName')}
                      error={Boolean(errors.contributorName)}
                      helperText={errors.contributorName?.message}
                    />
                    <TextField
                      label="Camp / Organization (Optional)"
                      fullWidth
                      {...register('organization')}
                    />
                  </Box>

                  <Box>
                    <Typography variant="caption" display="block" color="text.secondary" sx={{ mb: 0.5 }}>
                      Optional Supporting Evidence (JPEG, PNG, WebP, or PDF · max 5 MB)
                    </Typography>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setFiles(Array.from(e.target.files || []))}
                    />
                  </Box>

                  <OtpVerificationStep
                    purpose="need_submission"
                    label="Contact Verification (OTP) *"
                    onVerified={setVerifiedOtp}
                  />
                </Stack>
              </Box>

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting || !verifiedOtp}
              >
                {submitting ? 'Submitting Need Report...' : 'Submit Need Report'}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}
