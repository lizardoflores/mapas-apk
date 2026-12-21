// =========================================================================
// Paradas en Ruta v13 — Utilidades centrales, constantes y validadores
// =========================================================================

export const APP_VERSION = '13.0.0';
export const FALLBACK_COORDS = { lat: -33.495, lng: -70.713 };

export const LEGACY_PREFS_KEY = 'paradas_ruta_prefs_v6';
export const LEGACY_CACHE_PREFIX = 'paradas_ruta_cache_';

export const PRESET_ROOMS = {
  'hacia-puerto-montt': 'Hacia Puerto Montt',
  'hacia-la-serena': 'Hacia La Serena'
};

export const POI_TYPES = [
  'Área de descanso',
  'Estación de servicio',
  'Peaje',
  'Restaurante / Comida',
  'Mirador / Turístico',
  'Otro'
];

export const SERVICE_DEFINITIONS = [
  { key: 'combustible', label: 'Combustible' },
  { key: 'alimentacion', label: 'Alimentación' },
  { key: 'banos', label: 'Baños' },
  { key: 'estacionamiento', label: 'Estacionamiento' },
  { key: 'areaDescanso', label: 'Área de descanso' }
];

export const DEFAULT_GPS_CONFIG = {
  accuracyWarningMeters: 50,
  accuracyRejectMeters: 250,
  minMoveMeters: 12,
  signalLossSec: 25,
  stationaryDelaySec: 30
};

export const MAP_LAYERS_CONFIG = {
  google_streets: {
    name: 'Google Maps Roads',
    dark: false,
    cacheableOffline: false,
    url: 'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    options: { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' }
  },
  google_hybrid: {
    name: 'Google Satélite + Calles',
    dark: true,
    cacheableOffline: false,
    url: 'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    options: { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' }
  },
  google_sat: {
    name: 'Google Satélite Puro',
    dark: true,
    cacheableOffline: false,
    url: 'https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
    options: { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' }
  },
  osm: {
    name: 'OpenStreetMap',
    dark: false,
    cacheableOffline: false,
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }
  },
  esri_sat: {
    name: 'Esri Satélite',
    dark: true,
    cacheableOffline: false,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: { maxZoom: 19, attribution: '&copy; Esri' }
  },
  carto_voyager: {
    name: 'Carto Voyager',
    dark: false,
    cacheableOffline: false,
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    options: { maxZoom: 20, subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' }
  },
  carto_dark: {
    name: 'Carto Nocturno',
    dark: true,
    cacheableOffline: false,
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    options: { maxZoom: 20, subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' }
  },
  opentopo: {
    name: 'OpenTopoMap',
    dark: false,
    cacheableOffline: false,
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    options: { maxZoom: 17, attribution: '&copy; OpenTopoMap' }
  }
};

export const TIPO_STYLES = {
  'Área de descanso': {
    color: '#16a34a',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 3L4 14h16L12 3z"/><line x1="12" y1="14" x2="12" y2="21"/></svg>'
  },
  'Estación de servicio': {
    color: '#2563eb',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M3 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18"/><path d="M15 10h2a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2"/><line x1="6" y1="7" x2="12" y2="7"/></svg>'
  },
  'Peaje': {
    color: '#dc2626',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
  },
  'Restaurante / Comida': {
    color: '#ea580c',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><line x1="7" y1="2" x2="7" y2="22"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3v7"/></svg>'
  },
  'Mirador / Turístico': {
    color: '#9333ea',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>'
  },
  'Otro': {
    color: '#64748b',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="4"/></svg>'
  }
};

export function haptic(ms = 12) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(ms); } catch {}
  }
}

export function sanitizeRoomCode(raw) {
  return String(raw || 'hacia-puerto-montt')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'hacia-puerto-montt';
}

export function getRoomDisplayName(code) {
  return PRESET_ROOMS[code] || code;
}

export function sanitizePoiId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[.#$\[\]/\s]+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  return cleaned || null;
}

export function generateId(prefix = 'parada') {
  const rand = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generateOpId() {
  return generateId('op');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeCdata(str) {
  return String(str ?? '').replaceAll(']]>', ']]]]><![CDATA[>');
}

export function normalizeTextKey(str) {
  return String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeLogMessage(msg) {
  return String(msg ?? '')
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[KEY]')
    .replace(/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g, '[COORD]')
    .slice(0, 260);
}

// Validación centralizada de coordenadas (rechaza cadenas vacías, NaN, Infinity y rangos inválidos)
export function validateCoords(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return null;
  if (typeof lat === 'string' && lat.trim() === '') return null;
  if (typeof lng === 'string' && lng.trim() === '') return null;
  if (typeof lat === 'boolean' || typeof lng === 'boolean') return null;

  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return null;
  if (nLat < -90 || nLat > 90 || nLng < -180 || nLng > 180) return null;

  return { lat: nLat, lng: nLng };
}

export function parseGpsString(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parts = [];
  if (trimmed.includes(',')) {
    parts = trimmed.split(',').map(s => s.trim());
  } else if (trimmed.includes(';')) {
    parts = trimmed.split(';').map(s => s.trim());
  } else {
    parts = trimmed.split(/\s+/).filter(Boolean);
  }

  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return validateCoords(parts[0], parts[1]);
}

export function parseCoordinatesFromItem(item) {
  if (!item || typeof item !== 'object') return null;
  const latRaw = item.lat ?? item.latitud ?? item.latitude;
  const lngRaw = item.lng ?? item.lon ?? item.longitud ?? item.longitude;

  if (latRaw !== undefined && lngRaw !== undefined && latRaw !== null && lngRaw !== null) {
    const validated = validateCoords(latRaw, lngRaw);
    if (validated) return validated;
  }

  const gpsStr = item.gps ?? item.GPS ?? item.coordenadas ?? item.coords;
  if (typeof gpsStr === 'string') {
    return parseGpsString(gpsStr);
  }
  return null;
}

export function normalizeServices(raw) {
  const base = {
    combustible: false,
    alimentacion: false,
    banos: false,
    estacionamiento: false,
    areaDescanso: false
  };
  if (!raw || typeof raw !== 'object') return base;
  for (const def of SERVICE_DEFINITIONS) {
    base[def.key] = Boolean(raw[def.key]);
  }
  return base;
}

export function getActiveServiceLabels(servicios) {
  if (!servicios || typeof servicios !== 'object') return [];
  return SERVICE_DEFINITIONS.filter(d => Boolean(servicios[d.key])).map(d => d.label);
}

export function getPoiTimestampMs(poi) {
  if (!poi || typeof poi !== 'object') return 0;
  if (typeof poi.updatedAtMs === 'number' && Number.isFinite(poi.updatedAtMs)) {
    return poi.updatedAtMs;
  }
  for (const field of ['updatedAt', 'createdAt', 'ultimaVerificacion']) {
    const v = poi[field];
    if (typeof v === 'string' && v.trim()) {
      const parsed = Date.parse(v);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return 0;
}

export function normalizeSentido(raw, fallback = 'Norte-Sur') {
  const text = String(raw || '').trim().toLowerCase();
  if (text.includes('sur-norte') || text.includes('sur - norte') || text === 'sn') return 'Sur-Norte';
  if (text.includes('norte-sur') || text.includes('norte - sur') || text === 'ns') return 'Norte-Sur';
  return fallback === 'Sur-Norte' ? 'Sur-Norte' : 'Norte-Sur';
}

// Normaliza registros v12 o v13 preservando compatibilidad total e IDs existentes
export function normalizePoi(raw, options = {}) {
  const { userAlias = 'Usuario', fallbackSentido = 'Norte-Sur', preserveUpdatedAt = true, generateMissingId = true } = options;
  if (!raw || typeof raw !== 'object') return { poi: null, error: 'Registro vacío o no es objeto.' };

  const rawLugar = raw.lugar ?? raw.LUGAR ?? raw.nombre ?? raw.name ?? '';
  const lugar = String(rawLugar).trim();
  if (!lugar) return { poi: null, error: 'Falta el campo obligatorio LUGAR.' };

  const coords = parseCoordinatesFromItem(raw);
  if (!coords) return { poi: null, error: 'Coordenadas ausentes, no numéricas o fuera de rango.' };

  const rawId = raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== ''
    ? sanitizePoiId(raw.id)
    : (generateMissingId ? generateId() : null);

  if (!rawId) return { poi: null, error: 'Identificador inválido.' };

  const tipoRaw = String(raw.tipoParada ?? raw['TIPO PARADA'] ?? raw.tipo ?? 'Otro').trim();
  const tipoParada = POI_TYPES.includes(tipoRaw) ? tipoRaw : (tipoRaw || 'Otro');

  const kmRaw = raw.km ?? raw.KM ?? 0;
  const kmNum = (kmRaw === '' || kmRaw === null || kmRaw === undefined) ? 0 : Number(kmRaw);
  const km = Number.isFinite(kmNum) && kmNum >= 0 ? kmNum : 0;

  const sentido = normalizeSentido(raw.sentido ?? raw.SENTIDO ?? raw._groupSentido, fallbackSentido);

  const nowIso = new Date().toISOString();
  const createdAt = (typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt)))
    ? raw.createdAt
    : nowIso;

  const existingUpdated = (typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt)))
    ? raw.updatedAt
    : null;
  const updatedAt = preserveUpdatedAt ? (existingUpdated || createdAt) : nowIso;
  const updatedAtMs = Date.parse(updatedAt);

  const servicios = normalizeServices(raw.servicios);
  const estadoInfo = raw.estadoInfo === 'verificada' ? 'verificada' : 'pendiente';
  const ultimaVerificacion = (typeof raw.ultimaVerificacion === 'string' && !Number.isNaN(Date.parse(raw.ultimaVerificacion)))
    ? raw.ultimaVerificacion
    : null;

  const poi = {
    // Campos v12 obligatorios/compatibles
    id: rawId,
    lugar,
    tipoParada,
    km,
    lat: coords.lat,
    lng: coords.lng,
    gps: `${coords.lat}, ${coords.lng}`,
    sentido,
    author: String(raw.author || userAlias).trim() || userAlias,
    createdAt,
    // Campos v13 de sincronización y ficha ampliada (opcionales)
    updatedAt,
    updatedAtMs: Number.isFinite(updatedAtMs) ? updatedAtMs : Date.now(),
    updatedBy: String(raw.updatedBy || raw.author || userAlias).trim() || userAlias,
    referencia: String(raw.referencia ?? raw.direccion ?? '').trim(),
    establecimiento: String(raw.establecimiento ?? '').trim(),
    servicios,
    serviciosAdicionales: String(raw.serviciosAdicionales ?? '').trim(),
    observaciones: String(raw.observaciones ?? '').trim(),
    estadoInfo,
    ultimaVerificacion,
    photoIds: Array.isArray(raw.photoIds) ? raw.photoIds.filter(x => typeof x === 'string' && x.trim()).slice(0, 3) : []
  };

  return { poi, error: null };
}

// Serializa una parada manteniendo compatibilidad directa con Firebase v12 y exportaciones antiguas
export function serializePoiForRemote(poi) {
  const out = {
    id: poi.id,
    lugar: poi.lugar,
    tipoParada: poi.tipoParada,
    km: Number.isFinite(Number(poi.km)) ? Number(poi.km) : 0,
    lat: Number(poi.lat),
    lng: Number(poi.lng),
    gps: `${poi.lat}, ${poi.lng}`,
    sentido: poi.sentido,
    author: poi.author || 'Usuario',
    createdAt: poi.createdAt || new Date().toISOString(),
    updatedAt: poi.updatedAt || poi.createdAt || new Date().toISOString(),
    updatedAtMs: typeof poi.updatedAtMs === 'number' ? poi.updatedAtMs : getPoiTimestampMs(poi),
    updatedBy: poi.updatedBy || poi.author || 'Usuario'
  };

  if (poi.referencia) out.referencia = poi.referencia;
  if (poi.establecimiento) out.establecimiento = poi.establecimiento;
  if (poi.servicios && Object.values(poi.servicios).some(Boolean)) out.servicios = normalizeServices(poi.servicios);
  if (poi.serviciosAdicionales) out.serviciosAdicionales = poi.serviciosAdicionales;
  if (poi.observaciones) out.observaciones = poi.observaciones;
  if (poi.estadoInfo === 'verificada' || poi.ultimaVerificacion) {
    out.estadoInfo = poi.estadoInfo || 'pendiente';
    if (poi.ultimaVerificacion) out.ultimaVerificacion = poi.ultimaVerificacion;
  }
  if (Array.isArray(poi.photoIds) && poi.photoIds.length > 0) {
    out.photoIds = poi.photoIds;
  }

  return out;
}

export function calcDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistance(km) {
  if (km == null || !Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

export function calcBearingDeg(lat1, lon1, lat2, lon2) {
  const toRad = Math.PI / 180;
  const phi1 = lat1 * toRad;
  const phi2 = lat2 * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

export function angleDiffDeg(a, b) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function headingToCardinal(deg) {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

// Estima sentido carretera Chile (Ruta 5) solo si el rumbo tiene componente Norte/Sur clara
export function headingToSentido(deg) {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return null;
  const norm = ((deg % 360) + 360) % 360;
  if (norm >= 115 && norm <= 245) return 'Norte-Sur';
  if (norm <= 65 || norm >= 295) return 'Sur-Norte';
  return null;
}

export function formatRelativeTime(tsMs) {
  if (!tsMs || !Number.isFinite(tsMs)) return 'sin datos';
  const diffSec = Math.max(0, Math.round((Date.now() - tsMs) / 1000));
  if (diffSec < 5) return 'ahora';
  if (diffSec < 60) return `hace ${diffSec}s`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffHr = Math.round(diffMin / 60);
  return `hace ${diffHr}h`;
}

export function formatShortDate(iso) {
  if (!iso || typeof iso !== 'string') return 'Sin fecha';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Sin fecha';
  return d.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatDateTime(iso) {
  if (!iso || typeof iso !== 'string') return 'Nunca';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Nunca';
  return d.toLocaleString('es-CL', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
}

export function debounce(fn, delayMs = 200) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}

export function throttle(fn, intervalMs = 1500) {
  let lastRun = 0;
  let timer = null;
  return (...args) => {
    const now = Date.now();
    const remaining = intervalMs - (now - lastRun);
    if (remaining <= 0) {
      clearTimeout(timer);
      timer = null;
      lastRun = now;
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => {
        timer = null;
        lastRun = Date.now();
        fn(...args);
      }, remaining);
    }
  };
}

export function withTimeout(promise, ms = 10000, errorCode = 'TIMEOUT') {
  let timer = null;
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Tiempo agotado (${ms} ms)`);
      err.code = errorCode;
      reject(err);
    }, ms);
    Promise.resolve(promise).then(
      (val) => { clearTimeout(timer); resolve(val); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

export function clampGpsConfig(raw) {
  const num = (v, fb, min, max) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.min(max, Math.max(min, Math.round(n)));
  };
  return {
    accuracyWarningMeters: num(raw?.accuracyWarningMeters, DEFAULT_GPS_CONFIG.accuracyWarningMeters, 15, 200),
    accuracyRejectMeters: num(raw?.accuracyRejectMeters, DEFAULT_GPS_CONFIG.accuracyRejectMeters, 80, 1000),
    minMoveMeters: num(raw?.minMoveMeters, DEFAULT_GPS_CONFIG.minMoveMeters, 3, 100),
    signalLossSec: num(raw?.signalLossSec, DEFAULT_GPS_CONFIG.signalLossSec, 10, 120),
    stationaryDelaySec: num(raw?.stationaryDelaySec, DEFAULT_GPS_CONFIG.stationaryDelaySec, 10, 300)
  };
}

export function compressImageFile(file, maxDim = 960, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Archivo no es una imagen válida.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approxBytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
        resolve({ dataUrl, mimeType: 'image/jpeg', sizeBytes: approxBytes, width: w, height: h });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function showToast(msg) {
  const box = document.getElementById('toastBox');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.textContent = msg;
  box.innerHTML = '';
  box.appendChild(el);
}

const LOG_BUFFER = [];
const MAX_LOGS = 150;
let logPersistHandler = null;

export function bindLogPersistence(handler) {
  logPersistHandler = handler;
}

export function logDiagnostic(category, level, message) {
  const entry = {
    id: generateId('log'),
    ts: new Date().toISOString(),
    category: String(category || 'ui'),
    level: level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'info',
    message: sanitizeLogMessage(message)
  };
  LOG_BUFFER.unshift(entry);
  if (LOG_BUFFER.length > MAX_LOGS) LOG_BUFFER.length = MAX_LOGS;
  if (logPersistHandler) {
    Promise.resolve(logPersistHandler(entry)).catch(() => {});
  }
  return entry;
}

export function getMemoryLogs() {
  return [...LOG_BUFFER];
}

export function seedMemoryLogs(entries) {
  if (!Array.isArray(entries)) return;
  LOG_BUFFER.length = 0;
  entries
    .slice()
    .sort((a, b) => Date.parse(b.ts || 0) - Date.parse(a.ts || 0))
    .slice(0, MAX_LOGS)
    .forEach(e => LOG_BUFFER.push(e));
}

export function clearMemoryLogs() {
  LOG_BUFFER.length = 0;
}
