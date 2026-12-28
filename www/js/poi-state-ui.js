/**
 * Ruta5-NS v16.7 (Capacitor) - Conector de interfaz para poi-state.js
 * Centraliza la creación de marcadores Leaflet diferenciados (favoritos/visitados),
 * los botones de popup, el botón de descarga offline de viaje y el estado de cola sync.
 */

import {
  esFavorito,
  toggleFavorito,
  esVisitado,
  toggleVisitado,
  obtenerEstiloMarcador,
  descargarDatosViaje,
  cargarDatosViaje,
  encolarCambio,
  obtenerColaPendiente,
  iniciarAutoSync
} from './poi-state.js';

/**
 * Crea un marcador Leaflet (L.circleMarker) con estilo diferenciado y popup interactivo.
 */
export function crearMarcadorPoi(L, poi, onChange) {
  const estilo = obtenerEstiloMarcador(poi);
  const favActivo = esFavorito(poi.id);
  const visActivo = esVisitado(poi.id);

  const marker = L.circleMarker([Number(poi.lat), Number(poi.lng)], {
    radius: 9,
    fillColor: estilo.fillColor,
    color: estilo.color,
    weight: 2,
    opacity: estilo.opacity,
    fillOpacity: estilo.opacity,
    className: estilo.className
  });

  const badge = estilo.badge ? `${estilo.badge} ` : '';
  const popupHtml = `
    <div class="poi-popup-card">
      <strong>${badge}${poi.lugar || 'Parada'}</strong><br>
      <small>${poi.tipoParada || ''} · Km ${poi.km ?? '—'}</small>
      <div class="poi-popup-actions">
        <button type="button" data-action="fav" data-id="${poi.id}" class="${favActivo ? 'active-fav' : ''}">
          ${favActivo ? '★ Favorito' : '☆ Favorito'}
        </button>
        <button type="button" data-action="vis" data-id="${poi.id}" class="${visActivo ? 'active-vis' : ''}">
          ${visActivo ? '✓ Visitado' : '○ Visitado'}
        </button>
      </div>
    </div>
  `;

  marker.bindPopup(popupHtml);
  marker.on('popupopen', (e) => {
    const el = e.popup.getElement();
    if (!el) return;

    const favBtn = el.querySelector('[data-action="fav"]');
    const visBtn = el.querySelector('[data-action="vis"]');

    if (favBtn) {
      favBtn.addEventListener('click', () => {
        const nuevo = toggleFavorito(poi.id);
        if (typeof onChange === 'function') onChange('favorito', poi, nuevo);
      });
    }
    if (visBtn) {
      visBtn.addEventListener('click', () => {
        const nuevo = toggleVisitado(poi.id);
        if (typeof onChange === 'function') onChange('visitado', poi, nuevo);
      });
    }
  });

  return marker;
}

/**
 * Conecta el botón de descarga offline de datos de viaje y devuelve función de respaldo.
 */
export function conectarDescargaViaje(btnElement, getRoomId, getPois, onNotify) {
  if (!btnElement) return () => [];
  btnElement.addEventListener('click', () => {
    const roomId = getRoomId();
    const pois = getPois();
    const res = descargarDatosViaje(roomId, pois);
    const msg = res.ok
      ? `Viaje guardado offline: ${res.total} paradas de "${res.roomId}".`
      : 'No se pudo guardar el viaje en almacenamiento local.';
    if (typeof onNotify === 'function') onNotify(msg, res);
    else alert(msg);
  });

  return (roomId) => {
    const pack = cargarDatosViaje(roomId);
    return pack && Array.isArray(pack.pois) ? pack.pois : [];
  };
}

/**
 * Conecta la cola offline y la sincronización automática al recuperar conexión.
 */
export function conectarAutoSync(statusElement, syncHandler, onSyncComplete) {
  const actualizarTexto = () => {
    if (!statusElement) return;
    const n = obtenerColaPendiente().length;
    statusElement.textContent = n > 0
      ? `${n} cambio(s) pendiente(s) de sincronizar`
      : 'Sin cambios pendientes';
  };

  const detener = iniciarAutoSync(syncHandler, (resultado) => {
    actualizarTexto();
    if (typeof onSyncComplete === 'function') onSyncComplete(resultado);
  });

  actualizarTexto();

  return {
    encolar: (operacion) => {
      const total = encolarCambio(operacion);
      actualizarTexto();
      return total;
    },
    actualizarEstado: actualizarTexto,
    detener
  };
}
