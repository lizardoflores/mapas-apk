/**
 * Ruta5-NS (Capacitor) - Detección automática de sentido basada en geometría de Ruta 5
 * y estabilizada mediante una ventana móvil de varias lecturas GPS.
 */

import { proyectarEnRuta5 } from './ruta5-geometry.js';

const VENTANA_ESTABILIZACION = 5;
const MIN_CONSENSUS = 3;
let historialLecturas = [];
let sentidoConfirmado = null;

function diferenciaAngular(a, b) {
  const diff = Math.abs((((a - b) % 360) + 540) % 360 - 180);
  return diff;
}

export function resetDetectorSentido() {
  historialLecturas = [];
  sentidoConfirmado = null;
}

/**
 * Detecta el sentido usando la orientación real del segmento de Ruta 5 más cercano
 * y estabiliza el resultado con varias lecturas consecutivas.
 */
export function detectarSentidoAutomatico(headingDeg, speedMs, lat = null, lng = null, minSpeedMs = 3.0) {
  if (headingDeg == null || Number.isNaN(headingDeg)) {
    return sentidoConfirmado;
  }
  if (speedMs != null && !Number.isNaN(speedMs) && speedMs < minSpeedMs) {
    return sentidoConfirmado;
  }

  let lectura;
  if (lat != null && lng != null && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng))) {
    const proy = proyectarEnRuta5(Number(lat), Number(lng));
    const rumboNS = proy.segmentBearingNS;
    const rumboSN = (rumboNS + 180) % 360;
    const diffNS = diferenciaAngular(headingDeg, rumboNS);
    const diffSN = diferenciaAngular(headingDeg, rumboSN);
    lectura = diffNS <= diffSN ? 'Norte-Sur' : 'Sur-Norte';
  } else {
    // Respaldo si no se entregan coordenadas
    const normalized = ((headingDeg % 360) + 360) % 360;
    lectura = normalized >= 90 && normalized <= 270 ? 'Norte-Sur' : 'Sur-Norte';
  }

  historialLecturas.push(lectura);
  if (historialLecturas.length > VENTANA_ESTABILIZACION) {
    historialLecturas.shift();
  }

  const votosNS = historialLecturas.filter((s) => s === 'Norte-Sur').length;
  const votosSN = historialLecturas.length - votosNS;

  if (votosNS >= MIN_CONSENSUS) {
    sentidoConfirmado = 'Norte-Sur';
  } else if (votosSN >= MIN_CONSENSUS) {
    sentidoConfirmado = 'Sur-Norte';
  }

  return sentidoConfirmado;
}

export function filtrarPoisPorSentido(pois, sentidoActivo) {
  if (!Array.isArray(pois)) return [];
  if (!sentidoActivo || sentidoActivo === 'Ambos' || sentidoActivo === 'Todos') {
    return pois;
  }
  return pois.filter((p) => {
    const s = p && p.sentido ? String(p.sentido).trim() : '';
    return !s || s === 'Ambos' || s === sentidoActivo;
  });
}

export function sincronizarSelectorSentido(selectElement, headingDeg, speedMs, lat = null, lng = null) {
  const detectado = detectarSentidoAutomatico(headingDeg, speedMs, lat, lng);
  if (detectado && selectElement && selectElement.value !== detectado) {
    selectElement.value = detectado;
    selectElement.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return detectado;
}
