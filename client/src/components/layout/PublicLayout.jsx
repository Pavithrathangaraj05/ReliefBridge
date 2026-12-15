import React, { useState } from 'react';
import { Outlet, Link as RouterLink, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Container,
  IconButton,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Alert,
  Divider,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Incidents', to: '/incidents' },
  { label: 'Report Need', to: '/report-need' },
  { label: 'Offer Resources', to: '/contribute-resources' },
  { label: 'Volunteer', to: '/volunteer' },
  { label: 'Donate', to: '/donate' },
  { label: 'Track', to: '/track' },
  { label: 'Transparency', to: '/transparency' },
  { label: 'About', to: '/about' },
];

export default function PublicLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ bgcolor: '#09283E', color: '#E2E8F0', py: 0.75, px: 2, textAlign: 'center' }}>
        <Typography variant="caption">
          <strong>ReliefBridge Assessment Prototype</strong> · Operated by the fictional{' '}
          <em>District Relief Coordination Office</em> · Simulated incidents &amp; Test-Mode transactions only
        </Typography>
      </Box>

      <AppBar position="sticky" color="default" elevation={1} sx={{ bgcolor: '#FFFFFF' }}>
        <Container maxWidth="xl">
          <Toolbar disableGutters sx={{ justifyContent: 'space-between', gap: 1 }}>
            <Box
              component={RouterLink}
              to="/"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                textDecoration: 'none',
                color: 'primary.main',
              }}
            >
              <LocalHospitalIcon color="secondary" fontSize="large" />
              <Box>
                <Typography variant="h6" lineHeight={1.1} fontWeight={700}>
                  ReliefBridge
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  Disaster Relief Coordination
                </Typography>
              </Box>
            </Box>

            <Stack
              direction="row"
              spacing={0.5}
              sx={{ display: { xs: 'none', lg: 'flex' }, alignItems: 'center' }}
            >
              {NAV_ITEMS.map((item) => {
                const active =
                  item.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.to);
                return (
                  <Button
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    size="small"
                    color={active ? 'primary' : 'inherit'}
                    sx={{
                      bgcolor: active ? 'rgba(15, 61, 94, 0.08)' : 'transparent',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}
              <Button
                component={RouterLink}
                to="/admin/login"
                size="small"
                variant="outlined"
                startIcon={<AdminPanelSettingsIcon />}
                sx={{ ml: 1 }}
              >
                Admin
              </Button>
            </Stack>

            <IconButton
              sx={{ display: { xs: 'inline-flex', lg: 'none' } }}
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon />
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer anchor="right" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 260, p: 2 }}>
          <Typography variant="h6" fontWeight={700} color="primary" sx={{ mb: 1 }}>
            ReliefBridge
          </Typography>
          <Divider sx={{ mb: 1 }} />
          <List>
            {NAV_ITEMS.map((item) => (
              <ListItemButton
                key={item.to}
                component={RouterLink}
                to={item.to}
                onClick={() => setDrawerOpen(false)}
              >
                <ListItemText primary={item.label} />
              </ListItemButton>
            ))}
            <Divider sx={{ my: 1 }} />
            <ListItemButton
              component={RouterLink}
              to="/admin/login"
              onClick={() => setDrawerOpen(false)}
            >
              <ListItemText primary="Institution Admin Portal" />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>

      <Box component="main" sx={{ flex: 1, py: { xs: 3, md: 4 } }}>
        <Container maxWidth="xl">
          <Outlet />
        </Container>
      </Box>

      <Box component="footer" sx={{ bgcolor: '#0F172A', color: '#CBD5E1', py: 4, mt: 6 }}>
        <Container maxWidth="xl">
          <Alert severity="warning" sx={{ mb: 3 }}>
            Emergency Disclaimer: ReliefBridge is a student assessment coordination prototype using simulated incident records. In a real emergency, contact official local emergency responders directly.
          </Alert>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={700} color="#FFFFFF">
                ReliefBridge — District Relief Coordination Office (Demo)
              </Typography>
              <Typography variant="body2" color="#94A3B8">
                Public contribution · Institutional verification · Transparent resource allocation
              </Typography>
            </Box>
            <Stack direction="row" spacing={2}>
              <Button component={RouterLink} to="/transparency" color="inherit" size="small">
                Transparency
              </Button>
              <Button component={RouterLink} to="/about" color="inherit" size="small">
                Verification Policy
              </Button>
              <Button component={RouterLink} to="/contact" color="inherit" size="small">
                Contact
              </Button>
            </Stack>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
