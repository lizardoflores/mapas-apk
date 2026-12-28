/**
 * Ruta5-NS (Capacitor) - Gestión local de Favoritos, POIs visitados,
 * descarga de datos de viaje y sincronización automática al recuperar conexión.
 */

const KEYS = {
  FAVORITOS: 'ruta5ns_favoritos_v1',
  VISITADOS: 'ruta5ns_visitados_v1',
  OFFLINE_PACK_PREFIX: 'ruta5ns_viaje_room_',
  COLA_SYNC: 'ruta5ns_cola_sync_v1'
};

function leerJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function guardarJson(key, valor) {
  try {
    localStorage.setItem(key, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

// --- FAVORITOS ---
export function obtenerFavoritos() {
  return new Set(leerJson(KEYS.FAVORITOS, []));
}

export function esFavorito(poiId) {
  return obtenerFavoritos().has(String(poiId));
}

export function toggleFavorito(poiId) {
  const id = String(poiId);
  const set = obtenerFavoritos();
  if (set.has(id)) set.delete(id);
  else set.add(id);
  guardarJson(KEYS.FAVORITOS, Array.from(set));
  return set.has(id);
}

// --- POIs VISITADOS ---
export function obtenerVisitados() {
  return new Set(leerJson(KEYS.VISITADOS, []));
}

export function esVisitado(poiId) {
  return obtenerVisitados().has(String(poiId));
}

export function toggleVisitado(poiId) {
  const id = String(poiId);
  const set = obtenerVisitados();
  if (set.has(id)) set.delete(id);
  else set.add(id);
  guardarJson(KEYS.VISITADOS, Array.from(set));
  return set.has(id);
}

/**
 * Devuelve clases y colores para distinguir visualmente POIs en el mapa Leaflet.
 */
export function obtenerEstiloMarcador(poi) {
  const fav = esFavorito(poi.id);
  const vis = esVisitado(poi.id);
  if (vis) {
    return { className: 'poi-marker-visited', fillColor: '#64748b', color: '#334155', opacity: 0.65, badge: '✓' };
  }
  if (fav) {
    return { className: 'poi-marker-favorite', fillColor: '#f59e0b', color: '#b45309', opacity: 1.0, badge: '★' };
  }
  return { className: 'poi-marker-default', fillColor: '#15803d', color: '#064e3b', opacity: 1.0, badge: '' };
}

// --- DESCARGA DE DATOS DE VIAJE (OFFLINE) ---
export function descargarDatosViaje(roomId, pois) {
  const payload = {
    roomId,
    guardadoEn: new Date().toISOString(),
    total: Array.isArray(pois) ? pois.length : 0,
    pois: Array.isArray(pois) ? pois : []
  };
  const ok = guardarJson(`${KEYS.OFFLINE_PACK_PREFIX}${roomId}`, payload);
  return { ok, ...payload };
}

export function cargarDatosViaje(roomId) {
  return leerJson(`${KEYS.OFFLINE_PACK_PREFIX}${roomId}`, null);
}

// --- COLA OFFLINE Y SINCRONIZACIÓN AL RECUPERAR CONEXIÓN ---
export function obtenerColaPendiente() {
  return leerJson(KEYS.COLA_SYNC, []);
}

export function encolarCambio(operacion) {
  const cola = obtenerColaPendiente();
  cola.push({
    ...operacion,
    encoladoEn: Date.now()
  });
  guardarJson(KEYS.COLA_SYNC, cola);
  return cola.length;
}

export async function sincronizarPendientes(syncHandler) {
  if (!navigator.onLine || typeof syncHandler !== 'function') {
    return { sincronizados: 0, pendientes: obtenerColaPendiente().length };
  }
  const cola = obtenerColaPendiente();
  if (cola.length === 0) return { sincronizados: 0, pendientes: 0 };

  const restantes = [];
  let sincronizados = 0;

  for (const item of cola) {
    try {
      await syncHandler(item);
      sincronizados++;
    } catch {
      restantes.push(item);
    }
  }

  guardarJson(KEYS.COLA_SYNC, restantes);
  return { sincronizados, pendientes: restantes.length };
}

export function iniciarAutoSync(syncHandler, onResult = null) {
  const ejecutar = async () => {
    const res = await sincronizarPendientes(syncHandler);
    if (typeof onResult === 'function') onResult(res);
  };
  window.addEventListener('online', ejecutar);
  return () => window.removeEventListener('online', ejecutar);
}
