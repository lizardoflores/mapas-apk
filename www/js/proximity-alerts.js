/**
 * Ruta5-NS (Capacitor) - Alertas de proximidad usando distancia real por carretera (5 km)
 * y comprobación de que el POI esté por delante del vehículo.
 */

import {
  distanciaHaversineKm,
  distanciaPorCarreteraKm,
  estaPorDelante
} from './ruta5-geometry.js';

export const RADIO_ALERTA_KM = 5.0;
const poisAlertados = new Set();

export { distanciaHaversineKm, distanciaPorCarreteraKm, estaPorDelante };

export function resetAlertasProximidad() {
  poisAlertados.clear();
}

export function evaluarAlertasProximidad(
  latActual,
  lngActual,
  poisFiltrados,
  onAlert,
  opciones = {}
) {
  if (!Array.isArray(poisFiltrados) || typeof onAlert !== 'function') return [];

  const radioKm = typeof opciones === 'number' ? opciones : (opciones.radioKm ?? RADIO_ALERTA_KM);
  const sentido = typeof opciones === 'object' ? (opciones.sentido ?? null) : null;
  const soloPorDelante = typeof opciones === 'object' ? (opciones.soloPorDelante ?? true) : true;
  const disparadas = [];

  for (const poi of poisFiltrados) {
    if (!poi || poi.id == null || poisAlertados.has(poi.id)) continue;
    const lat = Number(poi.lat);
    const lng = Number(poi.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) continue;

    if (soloPorDelante && sentido && !estaPorDelante(latActual, lngActual, lat, lng, sentido)) {
      continue;
    }

    const distCarreteraKm = distanciaPorCarreteraKm(latActual, lngActual, lat, lng);
    if (distCarreteraKm <= radioKm) {
      poisAlertados.add(poi.id);
      if (navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
      const distRectaKm = distanciaHaversineKm(latActual, lngActual, lat, lng);
      const evento = { poi, distKm: distCarreteraKm, distCarreteraKm, distRectaKm };
      disparadas.push(evento);
      onAlert(poi, distCarreteraKm, evento);
    }
  }
  return disparadas;
}
