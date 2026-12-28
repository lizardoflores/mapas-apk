/**
 * Ruta5-NS (Capacitor) - Modo pantalla completa para maximizar el mapa
 */

const FULLSCREEN_CLASS = 'r5-fullscreen';

export const FULLSCREEN_CSS = `
body.${FULLSCREEN_CLASS} .secondary-control,
body.${FULLSCREEN_CLASS} .room-chip-btn,
body.${FULLSCREEN_CLASS} .sentido-pill-select,
body.${FULLSCREEN_CLASS} .poi-list-panel {
  display: none !important;
}
body.${FULLSCREEN_CLASS} #map {
  height: 100vh !important;
  width: 100vw !important;
}
`;

export function estaEnPantallaCompleta() {
  return document.body.classList.contains(FULLSCREEN_CLASS);
}

export async function activarPantallaCompleta(mapInstance = null) {
  document.body.classList.add(FULLSCREEN_CLASS);
  if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Ignorado si WebView restringe Fullscreen API
    }
  }
  if (mapInstance && typeof mapInstance.invalidateSize === 'function') {
    setTimeout(() => mapInstance.invalidateSize(), 150);
  }
  return true;
}

export async function salirPantallaCompleta(mapInstance = null) {
  document.body.classList.remove(FULLSCREEN_CLASS);
  if (document.exitFullscreen && document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      // Ignorado
    }
  }
  if (mapInstance && typeof mapInstance.invalidateSize === 'function') {
    setTimeout(() => mapInstance.invalidateSize(), 150);
  }
  return false;
}

export async function alternarPantallaCompleta(mapInstance = null) {
  return estaEnPantallaCompleta()
    ? salirPantallaCompleta(mapInstance)
    : activarPantallaCompleta(mapInstance);
}
