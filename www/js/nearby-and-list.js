/**
 * Ruta5-NS (Capacitor) - Detección de POIs cercanos y Vista de lista ordenada
 * por kilometraje y distancia real por carretera.
 */

import { distanciaPorCarreteraKm, estaPorDelante } from './ruta5-geometry.js';
import { esFavorito, esVisitado, toggleFavorito, toggleVisitado } from './poi-state.js';

export function enriquecerPoisConDistancia(pois, posActual, sentido = null) {
  if (!Array.isArray(pois)) return [];
  const tienePos = posActual && posActual.lat != null && posActual.lng != null;

  return pois.map((poi) => {
    const lat = Number(poi.lat);
    const lng = Number(poi.lng);
    const distKm =
      tienePos && !Number.isNaN(lat) && !Number.isNaN(lng)
        ? distanciaPorCarreteraKm(posActual.lat, posActual.lng, lat, lng)
        : null;
    const porDelante =
      tienePos && sentido && !Number.isNaN(lat) && !Number.isNaN(lng)
        ? estaPorDelante(posActual.lat, posActual.lng, lat, lng, sentido)
        : true;
    return {
      ...poi,
      distCarreteraKm: distKm,
      porDelante,
      favorito: esFavorito(poi.id),
      visitado: esVisitado(poi.id)
    };
  });
}

/**
 * Identifica automáticamente los POIs más relevantes próximos al vehículo.
 */
export function detectarPoisCercanos(pois, posActual, sentido = null, opciones = {}) {
  const radioKm = opciones.radioKm ?? 25;
  const maxItems = opciones.maxItems ?? 5;
  const enriquecidos = enriquecerPoisConDistancia(pois, posActual, sentido);

  return enriquecidos
    .filter((p) => p.distCarreteraKm != null && p.distCarreteraKm <= radioKm)
    .sort((a, b) => {
      if (a.porDelante !== b.porDelante) return a.porDelante ? -1 : 1;
      if (a.visitado !== b.visitado) return a.visitado ? 1 : -1;
      if (a.favorito !== b.favorito) return a.favorito ? -1 : 1;
      return a.distCarreteraKm - b.distCarreteraKm;
    })
    .slice(0, maxItems);
}

/**
 * Ordena la lista de POIs por 'distancia' o 'km' (kilometraje).
 */
export function ordenarPoisLista(pois, posActual, criterio = 'distancia', opciones = {}) {
  let lista = enriquecerPoisConDistancia(pois, posActual, opciones.sentido ?? null);
  if (opciones.soloFavoritos) lista = lista.filter((p) => p.favorito);
  if (opciones.ocultarVisitados) lista = lista.filter((p) => !p.visitado);

  return lista.sort((a, b) => {
    if (criterio === 'km') {
      return (Number(a.km) || 0) - (Number(b.km) || 0);
    }
    const da = a.distCarreteraKm ?? Infinity;
    const db = b.distCarreteraKm ?? Infinity;
    if (da !== db) return da - db;
    return (Number(a.km) || 0) - (Number(b.km) || 0);
  });
}

/**
 * Renderiza la vista de lista en un contenedor DOM.
 */
export function renderListaPois(container, poisOrdenados, callbacks = {}) {
  if (!container) return;
  container.innerHTML = '';

  if (!poisOrdenados.length) {
    container.innerHTML = '<div class="poi-list-empty">No hay paradas para mostrar.</div>';
    return;
  }

  for (const poi of poisOrdenados) {
    const row = document.createElement('div');
    row.className = `poi-list-row${poi.visitado ? ' is-visited' : ''}${poi.favorito ? ' is-favorite' : ''}`;
    const distLabel = poi.distCarreteraKm != null ? `${poi.distCarreteraKm.toFixed(1)} km` : '—';
    const kmLabel = poi.km != null ? `Km ${poi.km}` : '';

    row.innerHTML = `
      <div class="poi-list-main">
        <strong>${poi.lugar || 'Parada'}</strong>
        <small>${poi.tipoParada || ''} · ${kmLabel} · ${distLabel}</small>
      </div>
      <div class="poi-list-actions">
        <button type="button" class="btn-fav" aria-label="Favorito">${poi.favorito ? '★' : '☆'}</button>
        <button type="button" class="btn-vis" aria-label="Visitado">${poi.visitado ? '✓' : '○'}</button>
      </div>
    `;

    row.querySelector('.btn-fav').addEventListener('click', (e) => {
      e.stopPropagation();
      const nuevo = toggleFavorito(poi.id);
      if (callbacks.onToggleFavorito) callbacks.onToggleFavorito(poi, nuevo);
    });

    row.querySelector('.btn-vis').addEventListener('click', (e) => {
      e.stopPropagation();
      const nuevo = toggleVisitado(poi.id);
      if (callbacks.onToggleVisitado) callbacks.onToggleVisitado(poi, nuevo);
    });

    if (callbacks.onSelect) {
      row.addEventListener('click', () => callbacks.onSelect(poi));
    }

    container.appendChild(row);
  }
}
