/**
 * Ruta5-NS (Capacitor) - Accesos directos a Google Maps y Waze
 */

export function abrirEnGoogleMaps(lat, lng, label = 'Parada') {
  const q = encodeURIComponent(label);
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving&query=${q}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function abrirEnWaze(lat, lng) {
  const url = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
