const SERVICE_AREA = require('../config/serviceArea');

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;

  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  const c =
    2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function isInsideServiceArea(latitude, longitude) {
  const distance = calculateDistance(
    SERVICE_AREA.latitude,
    SERVICE_AREA.longitude,
    latitude,
    longitude
  );

  return {
    allowed: distance <= SERVICE_AREA.radiusInMeters,
    distanceInMeters: Math.round(distance),
  };
}

module.exports = {
  calculateDistance,
  isInsideServiceArea,
};