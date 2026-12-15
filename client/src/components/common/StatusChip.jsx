import React from 'react';
import { Chip } from '@mui/material';

const STATUS_MAP = {
  // Severities
  CRITICAL: { color: 'error', label: 'Critical' },
  HIGH: { color: 'warning', label: 'High' },
  MEDIUM: { color: 'info', label: 'Medium' },
  LOW: { color: 'default', label: 'Low' },

  // Incident & general statuses
  ACTIVE: { color: 'error', label: 'Active' },
  MONITORING: { color: 'warning', label: 'Monitoring' },
  RESOLVED: { color: 'success', label: 'Resolved' },
  CLOSED: { color: 'default', label: 'Closed' },
  DRAFT: { color: 'default', label: 'Draft' },
  ARCHIVED: { color: 'default', label: 'Archived' },

  // Verification
  PENDING: { color: 'warning', label: 'Pending' },
  UNDER_REVIEW: { color: 'info', label: 'Under Review' },
  NEEDS_CLARIFICATION: { color: 'warning', label: 'Needs Clarification' },
  VERIFIED: { color: 'success', label: 'Verified' },
  REJECTED: { color: 'error', label: 'Rejected' },
  OUTDATED: { color: 'default', label: 'Outdated' },

  // Needs & Resources
  OPEN: { color: 'error', label: 'Open' },
  PARTIAL: { color: 'warning', label: 'Partial' },
  FULFILLED: { color: 'success', label: 'Fulfilled' },
  AVAILABLE: { color: 'success', label: 'Available' },
  RESERVED: { color: 'info', label: 'Reserved' },
  EXHAUSTED: { color: 'default', label: 'Exhausted' },
  EXPIRED: { color: 'error', label: 'Expired' },

  // Allocations & Deliveries
  PROPOSED: { color: 'info', label: 'Proposed' },
  APPROVED: { color: 'primary', label: 'Approved' },
  DISPATCHED: { color: 'warning', label: 'Dispatched' },
  IN_TRANSIT: { color: 'warning', label: 'In Transit' },
  PARTIAL_DELIVERY: { color: 'warning', label: 'Partial Delivery' },
  DELIVERED: { color: 'success', label: 'Delivered' },
  RECEIVED: { color: 'success', label: 'Received' },
  FAILED: { color: 'error', label: 'Failed' },
  CANCELLED: { color: 'default', label: 'Cancelled' },

  // Donations
  CAPTURED: { color: 'success', label: 'Captured' },
  AUTHORIZED: { color: 'info', label: 'Authorized' },
  REFUNDED: { color: 'default', label: 'Refunded' },
  PARTIALLY_REFUNDED: { color: 'warning', label: 'Partially Refunded' },

  // Volunteers
  ASSIGNED: { color: 'info', label: 'Assigned' },
  INACTIVE: { color: 'default', label: 'Inactive' },
};

export default function StatusChip({ value, size = 'small' }) {
  const key = String(value || '').toUpperCase();
  const cfg = STATUS_MAP[key] || { color: 'default', label: value || 'Unknown' };
  return <Chip label={cfg.label} color={cfg.color} size={size} variant="filled" />;
}
