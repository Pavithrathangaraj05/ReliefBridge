import React, { useState } from 'react';
import { Outlet, Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Button,
  Divider,
  Chip,
  Stack,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/Dashboard';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import AssignmentIcon from '@mui/icons-material/Assignment';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import VolunteerActivismIcon from '@mui/icons-material/VolunteerActivism';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import PaymentsIcon from '@mui/icons-material/Payments';
import CampaignIcon from '@mui/icons-material/Campaign';
import BarChartIcon from '@mui/icons-material/BarChart';
import FlagIcon from '@mui/icons-material/Flag';
import HistoryIcon from '@mui/icons-material/History';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import PublicIcon from '@mui/icons-material/Public';
import { useAuth } from '../../hooks/useAuth';

const DRAWER_WIDTH = 260;

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: <DashboardIcon fontSize="small" /> },
  { label: 'Incidents', to: '/admin/incidents', icon: <WarningAmberIcon fontSize="small" /> },
  { label: 'Need submissions', to: '/admin/need-submissions', icon: <AssignmentIcon fontSize="small" /> },
  { label: 'Resource offers', to: '/admin/resource-offers', icon: <Inventory2Icon fontSize="small" /> },
  { label: 'Volunteer contributions', to: '/admin/volunteers', icon: <VolunteerActivismIcon fontSize="small" /> },
  { label: 'Verification queue', to: '/admin/review-queue', icon: <FactCheckIcon fontSize="small" /> },
  { label: 'Resource inventory', to: '/admin/inventory', icon: <WarehouseIcon fontSize="small" /> },
  { label: 'Matching and shortages', to: '/admin/matching', icon: <CompareArrowsIcon fontSize="small" /> },
  { label: 'Allocations', to: '/admin/allocations', icon: <ReceiptLongIcon fontSize="small" /> },
  { label: 'Delivery tracking', to: '/admin/deliveries', icon: <LocalShippingIcon fontSize="small" /> },
  { label: 'Monetary donations', to: '/admin/donations', icon: <PaymentsIcon fontSize="small" /> },
  { label: 'Campaigns', to: '/admin/campaigns', icon: <CampaignIcon fontSize="small" /> },
  { label: 'Reports and analytics', to: '/admin/analytics', icon: <BarChartIcon fontSize="small" /> },
  { label: 'Public corrections', to: '/admin/corrections', icon: <FlagIcon fontSize="small" /> },
  { label: 'Audit logs', to: '/admin/audit-logs', icon: <HistoryIcon fontSize="small" /> },
  { label: 'Settings', to: '/admin/settings', icon: <SettingsIcon fontSize="small" /> },
];

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { admin, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ p: 2, bgcolor: 'primary.main', color: 'white' }}>
        <Typography variant="subtitle1" fontWeight={700}>
          ReliefBridge Admin
        </Typography>
        <Typography variant="caption" sx={{ opacity: 0.85 }} display="block">
          {admin?.institutionName || 'District Relief Coordination Office'}
        </Typography>
      </Box>
      <Divider />
      <List dense sx={{ flex: 1, overflowY: 'auto', py: 1 }}>
        {ADMIN_NAV.map((item) => {
          const active =
            item.to === '/admin'
              ? location.pathname === '/admin'
              : location.pathname.startsWith(item.to);
          return (
            <ListItemButton
              key={item.to}
              component={RouterLink}
              to={item.to}
              selected={active}
              onClick={() => setMobileOpen(false)}
              sx={{
                mx: 1,
                borderRadius: 1.5,
                mb: 0.25,
              }}
            >
              <ListItemIcon sx={{ minWidth: 34, color: active ? 'primary.main' : 'inherit' }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: 13.5,
                  fontWeight: active ? 700 : 500,
                }}
              />
            </ListItemButton>
          );
        })}
      </List>
      <Divider />
      <Box sx={{ p: 1.5 }}>
        <Button
          fullWidth
          variant="outlined"
          color="error"
          size="small"
          startIcon={<LogoutIcon />}
          onClick={handleLogout}
        >
          Logout
        </Button>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        color="default"
        elevation={1}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: '#FFFFFF',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton
              edge="start"
              sx={{ display: { md: 'none' } }}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="subtitle1" fontWeight={700}>
              Institutional Operations Console
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center">
            <Chip
              label={admin?.name || admin?.email || 'Admin'}
              size="small"
              color="primary"
              variant="outlined"
            />
            <Button
              component={RouterLink}
              to="/"
              size="small"
              startIcon={<PublicIcon />}
            >
              Public Portal
            </Button>
          </Stack>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, md: 3 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          mt: 8,
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
