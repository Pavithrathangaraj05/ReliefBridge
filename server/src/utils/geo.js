function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes Haversine distance in kilometers between two GeoJSON [lng, lat] pairs.
 */
function calculateDistanceKm(coordsA, coordsB) {
  if (
    !Array.isArray(coordsA) ||
    !Array.isArray(coordsB) ||
    coordsA.length < 2 ||
    coordsB.length < 2
  ) {
    return null;
  }
  const [lng1, lat1] = coordsA.map(Number);
  const [lng2, lat2] = coordsB.map(Number);
  if ([lng1, lat1, lng2, lat2].some((v) => Number.isNaN(v))) {
    return null;
  }

  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

module.exports = { calculateDistanceKm };
