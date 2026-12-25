// =========================================================================
// Paradas en Ruta v13 — Navegación contextual (Top 3 próximas paradas)
// - Distancia en línea recta (Haversine): siempre disponible offline.
// - Distancia por carretera (OSRM): opcional solo con conexión y caché local.
// - Sin tiempos estimados inventados cuando no existe ruta real verificada.
// =========================================================================

import {
  angleDiffDeg,
  calcBearingDeg,
  calcDistanceKm,
  headingToSentido,
  logDiagnostic
} from './utils.js';

const ROAD_CACHE_TTL_MS = 10 * 60 * 1000;
const ROAD_TIMEOUT_MS = 5500;
const roadDistanceCache = new Map(); // key -> { km, ts, failed }
let activeRouteRequests = 0;
const MAX_CONCURRENT_ROUTE_REQS = 2;

export function buildWazeUrl(poi) {
  return `https://waze.com/ul?ll=${poi.lat},${poi.lng}&navigate=yes`;
}

export function buildGoogleMapsUrl(poi) {
  return `geo:${poi.lat},${poi.lng}?q=${poi.lat},${poi.lng}(${encodeURIComponent(poi.lugar)})`;
}

export function buildGoogleMapsShareUrl(poi) {
  return `https://www.google.com/maps/search/?api=1&query=${poi.lat},${poi.lng}`;
}

function makeRouteCacheKey(origin, poi) {
  // Redondeo ~110 m para reutilizar caché en vez de saturar API
  return `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}->${poi.lat.toFixed(4)},${poi.lng.toFixed(4)}`;
}

export function getCachedRoadDistanceKm(origin, poi) {
  if (!origin || !poi) return null;
  const key = makeRouteCacheKey(origin, poi);
  const entry = roadDistanceCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > ROAD_CACHE_TTL_MS) {
    roadDistanceCache.delete(key);
    return null;
  }
  return entry.failed ? null : entry.km;
}

// Consulta opcional OSRM solo cuando hay red y con caché; retorna null si no disponible
export async function fetchRoadDistanceKm(origin, poi) {
  if (!origin || !poi) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  const key = makeRouteCacheKey(origin, poi);
  const cached = roadDistanceCache.get(key);
  if (cached && Date.now() - cached.ts <= ROAD_CACHE_TTL_MS) {
    return cached.failed ? null : cached.km;
  }

  if (activeRouteRequests >= MAX_CONCURRENT_ROUTE_REQS) return null;
  activeRouteRequests++;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), ROAD_TIMEOUT_MS) : null;

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${poi.lng},${poi.lat}?overview=false&alternatives=false`;
    const resp = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const meters = data?.routes?.[0]?.distance;
    if (typeof meters !== 'number' || !Number.isFinite(meters)) {
      throw new Error('Respuesta sin distancia');
    }
    const km = meters / 1000;
    roadDistanceCache.set(key, { km, ts: Date.now(), failed: false });
    return km;
  } catch (err) {
    roadDistanceCache.set(key, { km: null, ts: Date.now(), failed: true });
    logDiagnostic('routing', 'warn', `Ruta por carretera no disponible: ${err?.message || 'timeout'}`);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
    activeRouteRequests = Math.max(0, activeRouteRequests - 1);
  }
}

/**
 * Calcula las 3 paradas más cercanas considerando rumbo y sentido de circulación.
 * NUNCA descarta paradas cuando el rumbo, velocidad o precisión son insuficientes;
 * solo las prioriza si la trayectoria es confiable.
 */
export function computeNearestStops(list, gpsSnap, maxCount = 3) {
  if (!gpsSnap?.pos || !Array.isArray(list) || list.length === 0) {
    return { items: [], directionContext: 'Sin ubicación GPS' };
  }

  const origin = gpsSnap.pos;
  const hasReliableHeading = (
    typeof gpsSnap.heading === 'number' &&
    Number.isFinite(gpsSnap.heading) &&
    (gpsSnap.speedMs === null || gpsSnap.speedMs >= 2.2) &&
    (gpsSnap.accuracy === null || gpsSnap.accuracy <= 75)
  );

  const estimatedSentido = hasReliableHeading ? headingToSentido(gpsSnap.heading) : null;

  const enriched = list.map(poi => {
    const distKm = typeof poi._distKm === 'number'
      ? poi._distKm
      : calcDistanceKm(origin.lat, origin.lng, poi.lat, poi.lng);

    const roadKm = getCachedRoadDistanceKm(origin, poi);
    let bearingToPoi = null;
    let deltaAngle = null;
    let aheadStatus = 'unknown'; // 'ahead' | 'behind' | 'side' | 'unknown'
    let priorityBucket = 0;

    if (hasReliableHeading) {
      bearingToPoi = calcBearingDeg(origin.lat, origin.lng, poi.lat, poi.lng);
      deltaAngle = angleDiffDeg(gpsSnap.heading, bearingToPoi);

      if (deltaAngle <= 85) {
        aheadStatus = 'ahead';
        priorityBucket = (estimatedSentido && poi.sentido === estimatedSentido) ? 0 : 1;
      } else if (deltaAngle <= 115) {
        aheadStatus = 'side';
        priorityBucket = 2;
      } else {
        aheadStatus = 'behind';
        priorityBucket = 3;
      }
    }

    return {
      ...poi,
      _distKm: distKm,
      _roadKm: roadKm,
      _deltaAngle: deltaAngle,
      _aheadStatus: aheadStatus,
      _priorityBucket: priorityBucket
    };
  });

  // Orden contextual: si hay rumbo confiable, prioriza paradas adelante y compatibles con sentido
  enriched.sort((a, b) => {
    if (hasReliableHeading) {
      if (a._priorityBucket !== b._priorityBucket) {
        // Evitar ocultar una parada extremadamente cercana (< 0.4 km) solo por ángulo lateral
        if (a._distKm > 0.4 && b._distKm > 0.4) {
          return a._priorityBucket - b._priorityBucket;
        }
      }
    }
    return a._distKm - b._distKm;
  });

  const directionContext = hasReliableHeading
    ? `Rumbo ${gpsSnap.headingCardinal || ''}${estimatedSentido ? ` (${estimatedSentido})` : ''}`
    : 'Rumbo insuficiente (orden por distancia)';

  return {
    items: enriched.slice(0, maxCount),
    directionContext,
    hasReliableHeading,
    estimatedSentido
  };
}
