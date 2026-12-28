/**
 * Ruta5-NS (Capacitor) - Alertas de proximidad de paradas (5 km antes)
 */

export const RADIO_ALERTA_KM = 5.0;
const poisAlertados = new Set();

export function distanciaHaversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLng = (lng2 - lng1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function resetAlertasProximidad() {
  poisAlertados.clear();
}

export function evaluarAlertasProximidad(latActual, lngActual, poisFiltrados, onAlert, radioKm = RADIO_ALERTA_KM) {
  if (!Array.isArray(poisFiltrados) || typeof onAlert !== 'function') return [];
  const disparadas = [];

  for (const poi of poisFiltrados) {
    if (!poi || poi.id == null || poisAlertados.has(poi.id)) continue;
    const lat = Number(poi.lat);
    const lng = Number(poi.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;

    const distKm = distanciaHaversineKm(latActual, lngActual, lat, lng);
    if (distKm <= radioKm) {
      poisAlertados.add(poi.id);
      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
      const evento = { poi, distKm };
      disparadas.push(evento);
      onAlert(poi, distKm);
    }
  }
  return disparadas;
}
