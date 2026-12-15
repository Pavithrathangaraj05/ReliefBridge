import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import theme from '../app/theme';
import OtpVerificationStep from '../components/common/OtpVerificationStep';
import ReportNeedPage from '../pages/public/ReportNeedPage';
import VolunteerPage from '../pages/public/VolunteerPage';
import api from '../services/api';
import { authService } from '../services/auth.service';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
  getApiErrorMessage: (err, fallback) => err?.message || fallback,
}));

vi.mock('../services/auth.service', () => ({
  authService: {
    requestPublicOtp: vi.fn(),
    verifyPublicOtp: vi.fn(),
  },
}));

describe('ReliefBridge Frontend Forms & OTP Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('completes OTP request and verification step', async () => {
    authService.requestPublicOtp.mockResolvedValueOnce({
      contact: 'helper@demo.org',
      contactType: 'EMAIL',
      purpose: 'need_submission',
      devOtp: '123456',
    });
    authService.verifyPublicOtp.mockResolvedValueOnce({
      verified: true,
      contact: 'helper@demo.org',
      contactType: 'EMAIL',
      purpose: 'need_submission',
      verificationToken: 'signed-otp-token',
    });

    const onVerified = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <OtpVerificationStep purpose="need_submission" onVerified={onVerified} />
      </ThemeProvider>
    );

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Email Address/i), 'helper@demo.org');
    await user.click(screen.getByRole('button', { name: /Send OTP/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/6-Digit OTP/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/6-Digit OTP/i), '123456');
    await user.click(screen.getByRole('button', { name: /Verify Code/i }));

    await waitFor(() => {
      expect(onVerified).toHaveBeenCalledWith({
        verificationToken: 'signed-otp-token',
        contact: 'helper@demo.org',
        contactType: 'EMAIL',
      });
    });
  });

  it('renders Report Need form and keeps submit disabled until OTP verified', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: '65a111111111111111111111', incidentCode: 'INC-1', title: 'Flood Demo' },
        ],
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <ReportNeedPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByText(/Report a Disaster-Related Need/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/GPS Latitude/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/GPS Longitude/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole('button', { name: /Submit Need Report/i });
    expect(submitBtn).toBeDisabled();
  });

  it('renders Volunteer registration with affiliation, ID upload, GPS enablement, and Phone OTP', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: [
          { _id: '65a111111111111111111111', incidentCode: 'INC-1', title: 'Flood Demo' },
        ],
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <VolunteerPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(
      await screen.findByRole('heading', { name: /Verified Volunteer Registration/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enable GPS Location/i })).toBeInTheDocument();
    expect(screen.getByText(/Phone Number Verification via SMS \/ Message OTP/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit Verified Volunteer Registration/i })).toBeDisabled();
  });
});
