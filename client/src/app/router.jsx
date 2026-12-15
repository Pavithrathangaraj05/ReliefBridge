import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LinearProgress } from '@mui/material';
import { useAuth } from '../hooks/useAuth';

import PublicLayout from '../components/layout/PublicLayout';
import AdminLayout from '../components/layout/AdminLayout';

import HomePage from '../pages/public/HomePage';
import IncidentsPage from '../pages/public/IncidentsPage';
import IncidentDetailPage from '../pages/public/IncidentDetailPage';
import ReportNeedPage from '../pages/public/ReportNeedPage';
import ContributeResourcesPage from '../pages/public/ContributeResourcesPage';
import VolunteerPage from '../pages/public/VolunteerPage';
import DonatePage from '../pages/public/DonatePage';
import TrackContributionPage from '../pages/public/TrackContributionPage';
import TransparencyPage from '../pages/public/TransparencyPage';
import AboutPage from '../pages/public/AboutPage';
import ContactPage from '../pages/public/ContactPage';

import AdminLoginPage from '../pages/admin/AdminLoginPage';
import AdminOverviewPage from '../pages/admin/AdminOverviewPage';
import AdminIncidentsPage from '../pages/admin/AdminIncidentsPage';
import AdminReviewQueuePage from '../pages/admin/AdminReviewQueuePage';
import AdminVolunteersPage from '../pages/admin/AdminVolunteersPage';
import AdminInventoryPage from '../pages/admin/AdminInventoryPage';
import AdminMatchingPage from '../pages/admin/AdminMatchingPage';
import AdminAllocationsPage from '../pages/admin/AdminAllocationsPage';
import AdminDeliveriesPage from '../pages/admin/AdminDeliveriesPage';
import AdminDonationsPage from '../pages/admin/AdminDonationsPage';
import AdminCampaignsPage from '../pages/admin/AdminCampaignsPage';
import AdminAnalyticsPage from '../pages/admin/AdminAnalyticsPage';
import AdminAuditLogsPage from '../pages/admin/AdminAuditLogsPage';
import AdminSettingsPage from '../pages/admin/AdminSettingsPage';

function ProtectedAdminRoute({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return <LinearProgress />;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return children;
}

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/incidents" element={<IncidentsPage />} />
        <Route path="/incidents/:id" element={<IncidentDetailPage />} />
        <Route path="/report-need" element={<ReportNeedPage />} />
        <Route path="/contribute-resources" element={<ContributeResourcesPage />} />
        <Route path="/volunteer" element={<VolunteerPage />} />
        <Route path="/donate" element={<DonatePage />} />
        <Route path="/track" element={<TrackContributionPage />} />
        <Route path="/transparency" element={<TransparencyPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
      </Route>

      <Route path="/admin/login" element={<AdminLoginPage />} />

      <Route
        path="/admin"
        element={
          <ProtectedAdminRoute>
            <AdminLayout />
          </ProtectedAdminRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="incidents" element={<AdminIncidentsPage />} />
        <Route
          path="need-submissions"
          element={
            <AdminReviewQueuePage
              defaultType="NEED"
              pageTitle="Need Submissions"
            />
          }
        />
        <Route
          path="resource-offers"
          element={
            <AdminReviewQueuePage
              defaultType="RESOURCE"
              pageTitle="Resource Offers"
            />
          }
        />
        <Route path="volunteers" element={<AdminVolunteersPage />} />
        <Route path="review-queue" element={<AdminReviewQueuePage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="matching" element={<AdminMatchingPage />} />
        <Route path="allocations" element={<AdminAllocationsPage />} />
        <Route path="deliveries" element={<AdminDeliveriesPage />} />
        <Route path="donations" element={<AdminDonationsPage />} />
        <Route path="campaigns" element={<AdminCampaignsPage />} />
        <Route path="analytics" element={<AdminAnalyticsPage />} />
        <Route
          path="corrections"
          element={
            <AdminReviewQueuePage
              onlyCorrections
              pageTitle="Public Correction Reports"
            />
          }
        />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
