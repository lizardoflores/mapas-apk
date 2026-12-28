/**
 * Ruta5-NS (Capacitor) - Filtrado automático de POI según sentido de circulación (SENTIDO)
 */

export function detectarSentidoAutomatico(headingDeg, speedMs, minSpeedMs = 3.0) {
  if (headingDeg == null || Number.isNaN(headingDeg)) {
    return null;
  }
  if (speedMs != null && !Number.isNaN(speedMs) && speedMs < minSpeedMs) {
    return null; // Evita cambios erráticos detenido o a baja velocidad
  }
  const normalized = ((headingDeg % 360) + 360) % 360;
  // Rumbo sur (90° a 270°) -> Norte-Sur; resto -> Sur-Norte
  return (normalized >= 90 && normalized <= 270) ? 'Norte-Sur' : 'Sur-Norte';
}

export function filtrarPoisPorSentido(pois, sentidoActivo) {
  if (!Array.isArray(pois)) return [];
  if (!sentidoActivo || sentidoActivo === 'Ambos' || sentidoActivo === 'Todos') {
    return pois;
  }
  return pois.filter((p) => {
    const s = (p && p.sentido) ? String(p.sentido).trim() : '';
    return !s || s === 'Ambos' || s === sentidoActivo;
  });
}

export function sincronizarSelectorSentido(selectElement, headingDeg, speedMs) {
  const detectado = detectarSentidoAutomatico(headingDeg, speedMs);
  if (detectado && selectElement && selectElement.value !== detectado) {
    selectElement.value = detectado;
    selectElement.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return detectado;
}
