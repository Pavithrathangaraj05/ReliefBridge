import React from 'react';
import { Box, Typography } from '@mui/material';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';

export default function IncidentMap({ incidents = [], height = 320 }) {
  const validMarkers = incidents.filter((inc) => {
    const coords = inc?.location?.coordinates?.coordinates;
    return Array.isArray(coords) && coords.length === 2 && (coords[0] !== 0 || coords[1] !== 0);
  });

  const center = validMarkers.length
    ? [validMarkers[0].location.coordinates.coordinates[1], validMarkers[0].location.coordinates.coordinates[0]]
    : [9.9312, 76.2673];

  return (
    <Box sx={{ height, width: '100%', borderRadius: 2, overflow: 'hidden', border: '1px solid #E2E8F0' }}>
      <MapContainer center={center} zoom={7} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {validMarkers.map((inc) => {
          const [lng, lat] = inc.location.coordinates.coordinates;
          const color =
            inc.severity === 'CRITICAL'
              ? '#C62828'
              : inc.severity === 'HIGH'
              ? '#ED6C02'
              : '#0F3D5E';
          return (
            <CircleMarker
              key={inc._id}
              center={[lat, lng]}
              radius={10}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.7 }}
            >
              <Popup>
                <Typography variant="subtitle2" fontWeight={700}>
                  {inc.title}
                </Typography>
                <Typography variant="caption" display="block">
                  {inc.location?.district}, {inc.location?.state} · {inc.severity}
                </Typography>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </Box>
  );
}
