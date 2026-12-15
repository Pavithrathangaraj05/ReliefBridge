import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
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
  Chip,
  Divider,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import BadgeIcon from '@mui/icons-material/Badge';
import api, { getApiErrorMessage } from '../../services/api';
import OtpVerificationStep from '../../components/common/OtpVerificationStep';

const SKILLS = [
  'Medical Support',
  'Logistics',
  'Driving',
  'Food Distribution',
  'Communication',
  'Shelter Operations',
];

const AFFILIATIONS = [
  { value: 'INDEPENDENT', label: 'Independent / General Public Volunteer (No Affiliation)' },
  { value: 'GOVT_EMPLOYEE', label: 'Government Employee' },
  { value: 'NCC', label: 'NCC (National Cadet Corps)' },
  { value: 'NSS', label: 'NSS (National Service Scheme)' },
  { value: 'RED_CROSS', label: 'Red Cross Society' },
  { value: 'RELEVANT_ORG', label: 'Relevant Relief Organization / NGO' },
];

const ID_CARDS = [
  { value: 'AADHAAR', label: 'Aadhaar Card' },
  { value: 'VOTER_ID', label: 'Voter ID (EPIC)' },
  { value: 'DRIVING_LICENSE', label: 'Driving License' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'GOVT_ID', label: 'Government Employee ID Card' },
  { value: 'ORG_ID', label: 'NCC / NSS / Red Cross / NGO Official ID' },
];

export default function VolunteerPage() {
  const [incidents, setIncidents] = useState([]);
  const [incidentId, setIncidentId] = useState('');
  const [name, setName] = useState('');
  const [affiliationType, setAffiliationType] = useState('INDEPENDENT');
  const [organization, setOrganization] = useState('');
  const [idCardType, setIdCardType] = useState('AADHAAR');
  const [idCardNumber, setIdCardNumber] = useState('');
  const [idProofFile, setIdProofFile] = useState(null);

  const [selectedSkills, setSelectedSkills] = useState(['Logistics']);
  const [preferredServiceArea, setPreferredServiceArea] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [description, setDescription] = useState('');

  const [verifiedOtp, setVerifiedOtp] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  useEffect(() => {
    api.get('/incidents?limit=50').then((res) => setIncidents(res.data.data || [])).catch(() => {});
  }, []);

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleEnableGps = () => {
    setGpsStatus('');
    if (!navigator.geolocation) {
      setGpsStatus('Browser geolocation unavailable; enter coordinates below to enable GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsEnabled(true);
        setGpsStatus('Device GPS location enabled and locked.');
      },
      () => {
        setGpsStatus('GPS permission blocked. Enter valid Latitude & Longitude manually to proceed.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleManualCoordsChange = (nextLat, nextLng) => {
    setLatitude(nextLat);
    setLongitude(nextLng);
    const latNum = Number(nextLat);
    const lngNum = Number(nextLng);
    if (
      nextLat !== '' &&
      nextLng !== '' &&
      !Number.isNaN(latNum) &&
      !Number.isNaN(lngNum) &&
      (latNum !== 0 || lngNum !== 0)
    ) {
      setGpsEnabled(true);
    } else {
      setGpsEnabled(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!gpsEnabled) {
      setError('Please enable GPS location or provide valid GPS coordinates before submitting.');
      return;
    }
    if (!idProofFile) {
      setError('Please upload a Government or Institutional ID Card image/PDF.');
      return;
    }
    if (!verifiedOtp) {
      setError('Please verify your phone number via SMS/Message OTP first.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post(
        '/submissions/volunteers',
        {
          incidentId: incidentId || null,
          contributor: { name, organization },
          details: {
            affiliationType,
            idCardType,
            idCardNumber,
            gpsEnabled: true,
            skills: selectedSkills,
            preferredServiceArea,
            description,
          },
          location: {
            address,
            coordinates: {
              type: 'Point',
              coordinates: [Number(longitude), Number(latitude)],
            },
          },
        },
        { headers: { 'x-otp-token': verifiedOtp.verificationToken } }
      );

      const submission = data.data;
      const fd = new FormData();
      fd.append('files', idProofFile);
      await api.post(`/submissions/${submission._id}/evidence`, fd);

      setCreated(submission);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to register volunteer'));
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <Card sx={{ maxWidth: 640, mx: 'auto' }}>
        <CardContent sx={{ p: 4, textAlign: 'center' }}>
          <CheckCircleIcon color="success" sx={{ fontSize: 52, mb: 1 }} />
          <Typography variant="h5" fontWeight={700} gutterBottom>
            Volunteer Registration Received
          </Typography>
          <Typography variant="body1" sx={{ mb: 1 }}>
            Reference Number: <strong>{created.referenceCode}</strong>
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Your affiliation, ID proof, GPS coordinates, and phone OTP verification are queued for institutional review.
          </Typography>
          <Button component={RouterLink} to={`/track?ref=${created.referenceCode}`} variant="contained">
            Track Registration
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box maxWidth={820} mx="auto">
      <Typography variant="h4" fontWeight={700} gutterBottom>
        Verified Volunteer Registration
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Open to independent public volunteers as well as Government Employees, NCC, NSS, Red Cross, and relief organizations. Fields marked with <strong>*</strong> are mandatory.
      </Typography>

      <Card>
        <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
          <form onSubmit={handleSubmit}>
            <Stack spacing={3}>
              {error && <Alert severity="error">{error}</Alert>}

              {/* Section 1: Affiliation & Identity */}
              <Box>
                <Typography variant="subtitle1" fontWeight={700} color="primary" gutterBottom>
                  1. Official Affiliation &amp; Government / Organization ID Proof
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
                      label="Full Name (as on ID Card)"
                      required
                      fullWidth
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                    <TextField
                      select
                      label="Affiliation (Optional)"
                      fullWidth
                      value={affiliationType}
                      onChange={(e) => setAffiliationType(e.target.value)}
                    >
                      {AFFILIATIONS.map((a) => (
                        <MenuItem key={a.value} value={a.value}>{a.label}</MenuItem>
                      ))}
                    </TextField>
                  </Box>

                  <TextField
                    label="Department / Battalion / Unit / Organization Name (Optional)"
                    fullWidth
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Optional — e.g., 7 Kerala Bn NCC / NSS Unit 114 / Leave blank if independent"
                  />

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 2,
                    }}
                  >
                    <TextField
                      select
                      label="Government / Institutional ID Card Type"
                      required
                      fullWidth
                      value={idCardType}
                      onChange={(e) => setIdCardType(e.target.value)}
                    >
                      {ID_CARDS.map((id) => (
                        <MenuItem key={id.value} value={id.value}>{id.label}</MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      label="ID Card Number (stored masked)"
                      required
                      fullWidth
                      value={idCardNumber}
                      onChange={(e) => setIdCardNumber(e.target.value)}
                      placeholder="Last 4 digits shown to reviewers"
                    />
                  </Box>

                  <Box sx={{ p: 2, border: '1px dashed #94A3B8', borderRadius: 2, bgcolor: '#F8FAFC' }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <BadgeIcon color="primary" fontSize="small" />
                      <Typography variant="subtitle2" fontWeight={700}>
                        Upload Government / Institutional ID Card Copy * (JPEG, PNG, WebP, or PDF)
                      </Typography>
                    </Stack>
                    <input
                      type="file"
                      required
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setIdProofFile(e.target.files?.[0] || null)}
                    />
                    {idProofFile && (
                      <Typography variant="caption" color="success.main" display="block" sx={{ mt: 0.5 }}>
                        Attached: {idProofFile.name}
                      </Typography>
                    )}
                  </Box>
                </Stack>
              </Box>

              <Divider />

              {/* Section 2: GPS Location & Skills */}
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle1" fontWeight={700} color="primary">
                    2. GPS Location &amp; Deployment Skills
                  </Typography>
                  <Button
                    type="button"
                    variant={gpsEnabled ? 'contained' : 'outlined'}
                    color={gpsEnabled ? 'success' : 'primary'}
                    size="small"
                    startIcon={<MyLocationIcon />}
                    onClick={handleEnableGps}
                  >
                    {gpsEnabled ? 'GPS Location Enabled' : 'Enable GPS Location *'}
                  </Button>
                </Stack>

                <Stack spacing={2}>
                  {gpsStatus && <Alert severity={gpsEnabled ? 'success' : 'warning'}>{gpsStatus}</Alert>}

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                      gap: 2,
                    }}
                  >
                    <TextField
                      label="GPS Latitude"
                      type="number"
                      inputProps={{ step: 'any' }}
                      required
                      fullWidth
                      value={latitude}
                      onChange={(e) => handleManualCoordsChange(e.target.value, longitude)}
                    />
                    <TextField
                      label="GPS Longitude"
                      type="number"
                      inputProps={{ step: 'any' }}
                      required
                      fullWidth
                      value={longitude}
                      onChange={(e) => handleManualCoordsChange(latitude, e.target.value)}
                    />
                  </Box>

                  <TextField
                    select
                    label="Preferred Incident (Optional)"
                    fullWidth
                    value={incidentId}
                    onChange={(e) => setIncidentId(e.target.value)}
                  >
                    <MenuItem value="">Any Active Incident</MenuItem>
                    {incidents.map((inc) => (
                      <MenuItem key={inc._id} value={inc._id}>
                        {inc.incidentCode} — {inc.title}
                      </MenuItem>
                    ))}
                  </TextField>

                  <Box>
                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                      Select Skills *
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {SKILLS.map((skill) => {
                        const active = selectedSkills.includes(skill);
                        return (
                          <Chip
                            key={skill}
                            label={skill}
                            color={active ? 'primary' : 'default'}
                            variant={active ? 'filled' : 'outlined'}
                            onClick={() => toggleSkill(skill)}
                          />
                        );
                      })}
                    </Stack>
                  </Box>

                  <TextField
                    label="Preferred Service Area / District"
                    required
                    fullWidth
                    value={preferredServiceArea}
                    onChange={(e) => setPreferredServiceArea(e.target.value)}
                  />

                  <TextField
                    label="Current Base Address"
                    required
                    fullWidth
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />

                  <TextField
                    label="Availability & Notes"
                    multiline
                    rows={2}
                    fullWidth
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Stack>
              </Box>

              <Divider />

              {/* Section 3: Phone Number SMS OTP Verification */}
              <OtpVerificationStep
                purpose="volunteer_registration"
                label="Phone Number Verification via SMS / Message OTP *"
                allowedMethods={['PHONE']}
                defaultMethod="PHONE"
                onVerified={setVerifiedOtp}
              />

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting || !verifiedOtp || !gpsEnabled || !idProofFile || selectedSkills.length === 0}
              >
                {submitting ? 'Submitting Registration...' : 'Submit Verified Volunteer Registration'}
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}
