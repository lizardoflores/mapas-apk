/** Ruta5-NS: utilidades puras y servicios de mejora compatibles con el esquema v16. */
export const FALLBACK_POSITION = Object.freeze({ lat: -33.495, lng: -70.713 });
export const ROOM_CODE_RE = /^[a-z0-9_-]{1,40}$/;

export function normalizeCoordinates(value, lng) {
  let lat = value;
  if (value && typeof value === 'object') ({ lat, lng } = value);
  if (typeof lat === 'string' && lng === undefined) {
    const parts = lat.split(',').map(v => Number(v.trim()));
    if (parts.length !== 2) return null;
    [lat, lng] = parts;
  }
  lat = Number(lat); lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export function distanceKm(a, b) {
  const p1 = normalizeCoordinates(a); const p2 = normalizeCoordinates(b);
  if (!p1 || !p2) return null;
  const rad = n => n * Math.PI / 180;
  const dLat = rad(p2.lat - p1.lat), dLng = rad(p2.lng - p1.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(p1.lat)) * Math.cos(rad(p2.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function inferTravelSense(heading) {
  if (!Number.isFinite(Number(heading))) return null;
  const h = ((Number(heading) % 360) + 360) % 360;
  // En Ruta 5: rumbo general norte-sur entre 135° y 315°.
  return h >= 90 && h < 270 ? 'Norte-Sur' : 'Sur-Norte';
}

export function signedKmDelta(currentKm, poiKm, sense) {
  const a = Number(currentKm), b = Number(poiKm);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return sense === 'Sur-Norte' ? a - b : b - a;
}

export function sortPoisByProgress(pois, currentKm, sense, position) {
  return [...pois].map(p => ({ ...p, _kmAhead: signedKmDelta(currentKm, p.km, sense), _distKm: position ? distanceKm(position, p) : null }))
    .sort((a, b) => {
      const aa = a._kmAhead, bb = b._kmAhead;
      const aAhead = aa !== null && aa >= 0, bAhead = bb !== null && bb >= 0;
      if (aAhead !== bAhead) return aAhead ? -1 : 1;
      if (aAhead && bAhead) return aa - bb;
      return (a._distKm ?? Infinity) - (b._distKm ?? Infinity);
    });
}

export function validateRoomCode(raw) {
  const value = String(raw ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-');
  return ROOM_CODE_RE.test(value) ? value : null;
}

export function normalizePoi(input, alias = 'Sin alias', now = Date.now()) {
  if (!input || typeof input !== 'object') return { error: 'Registro no válido.' };
  const lugar = String(input.lugar ?? input.LUGAR ?? input.nombre ?? input.name ?? '').trim();
  const coords = normalizeCoordinates(input.lat != null ? { lat: input.lat, lng: input.lng } : input.gps ?? input.GPS);
  const sentidoRaw = String(input.sentido ?? input.SENTIDO ?? input._groupSentido ?? 'Norte-Sur').trim();
  const sentido = sentidoRaw.includes('Sur-Norte') ? 'Sur-Norte' : sentidoRaw.includes('Norte-Sur') ? 'Norte-Sur' : null;
  const kmRaw = Number(input.km ?? input.KM ?? 0);
  if (!lugar) return { error: 'Falta LUGAR.' };
  if (!coords) return { error: `GPS inválido para ${lugar}.` };
  if (!sentido) return { error: `SENTIDO inválido para ${lugar}.` };
  if (!Number.isFinite(kmRaw) || kmRaw < 0) return { error: `KM inválido para ${lugar}.` };
  return { poi: {
    ...input, id: String(input.id || `poi_${now}_${Math.random().toString(36).slice(2, 8)}`),
    lugar, tipoParada: String(input.tipoParada ?? input['TIPO PARADA'] ?? input.tipo ?? 'Otro'),
    km: kmRaw, lat: coords.lat, lng: coords.lng, gps: `${coords.lat}, ${coords.lng}`, sentido,
    author: String(input.author || alias), createdAt: input.createdAt || new Date(now).toISOString(),
    updatedAt: input.updatedAt || new Date(now).toISOString(), updatedAtMs: Number(input.updatedAtMs || now), updatedBy: String(input.updatedBy || alias)
  } };
}

export function findPoiDuplicate(candidate, existing, thresholdMeters = 100) {
  const name = candidate.lugar.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return existing.find(p => {
    const other = String(p.lugar ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return p.id === candidate.id || (p.sentido === candidate.sentido && (other === name || (distanceKm(candidate, p) ?? Infinity) * 1000 <= thresholdMeters));
  }) || null;
}

export function previewImport(records, existing, alias) {
  const accepted = [], errors = [], duplicates = [];
  for (const record of records) {
    const result = normalizePoi(record, alias);
    if (result.error) { errors.push(result.error); continue; }
    const duplicate = findPoiDuplicate(result.poi, [...existing, ...accepted]);
    if (duplicate) duplicates.push({ candidate: result.poi, existing: duplicate });
    else accepted.push(result.poi);
  }
  return { accepted, duplicates, errors, total: records.length };
}

export function filterPois(pois, { query = '', type = 'TODOS', sense = 'TODOS', maxDistance = Infinity, position = null } = {}) {
  const q = query.trim().toLocaleLowerCase();
  return pois.filter(p => (type === 'TODOS' || p.tipoParada === type) && (sense === 'TODOS' || p.sentido === sense))
    .map(p => ({ ...p, _distKm: position ? distanceKm(position, p) : null }))
    .filter(p => (!q || [p.lugar, p.km, p.tipoParada, p.sentido].some(v => String(v ?? '').toLocaleLowerCase().includes(q))) && (p._distKm == null || p._distKm <= maxDistance));
}

export function debounce(fn, delay = 250) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

const LOG_KEY = 'ruta5ns_error_log_v1';
export function logLocalError(error, context = 'app') {
  try {
    const entries = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    entries.push({ at: new Date().toISOString(), context, message: String(error?.message || error), stack: String(error?.stack || '').slice(0, 4000) });
    localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(-200)));
  } catch { /* El registro nunca debe interrumpir la aplicación. */ }
}
export function exportErrorLog() { return localStorage.getItem(LOG_KEY) || '[]'; }

export function buildBackup(rooms, exportedAt = new Date().toISOString()) {
  return { schemaVersion: 1, app: 'Ruta5-NS', exportedAt, rooms };
}
