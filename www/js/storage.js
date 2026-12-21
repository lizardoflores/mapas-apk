// =========================================================================
// Paradas en Ruta v13 — Persistencia local IndexedDB + cola offline + migración v12
// =========================================================================

import {
  LEGACY_CACHE_PREFIX,
  LEGACY_PREFS_KEY,
  DEFAULT_GPS_CONFIG,
  clampGpsConfig,
  generateOpId,
  getPoiTimestampMs,
  logDiagnostic,
  normalizePoi,
  sanitizeRoomCode
} from './utils.js';

const DB_NAME = 'paradas_ruta_db';
const DB_VERSION = 1;
const MAX_LOG_RECORDS = 150;

let dbInstance = null;
let fallbackMemoryMode = false;
const memFallback = {
  paradas: new Map(),
  syncQueue: new Map(),
  photos: new Map(),
  meta: new Map(),
  logs: []
};

function makeParadaKey(roomCode, poiId) {
  return `${roomCode}::${poiId}`;
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Error IndexedDB'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Transacción IndexedDB falló'));
    tx.onabort = () => reject(tx.error || new Error('Transacción IndexedDB abortada'));
  });
}

export async function openDatabase() {
  if (dbInstance) return dbInstance;
  if (fallbackMemoryMode) return null;

  if (typeof indexedDB === 'undefined') {
    fallbackMemoryMode = true;
    logDiagnostic('storage', 'error', 'IndexedDB no disponible; usando memoria temporal.');
    return null;
  }

  try {
    dbInstance = await new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;

        if (!db.objectStoreNames.contains('paradas')) {
          const store = db.createObjectStore('paradas', { keyPath: 'storageKey' });
          store.createIndex('roomCode', 'roomCode', { unique: false });
          store.createIndex('updatedAtMs', 'updatedAtMs', { unique: false });
        }

        if (!db.objectStoreNames.contains('syncQueue')) {
          const q = db.createObjectStore('syncQueue', { keyPath: 'opId' });
          q.createIndex('roomCode', 'roomCode', { unique: false });
          q.createIndex('poiId', 'poiId', { unique: false });
          q.createIndex('status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains('photos')) {
          const p = db.createObjectStore('photos', { keyPath: 'photoId' });
          p.createIndex('poiId', 'poiId', { unique: false });
          p.createIndex('roomCode', 'roomCode', { unique: false });
        }

        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains('logs')) {
          const l = db.createObjectStore('logs', { keyPath: 'id' });
          l.createIndex('ts', 'ts', { unique: false });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB'));
    });

    dbInstance.onversionchange = () => {
      dbInstance.close();
      dbInstance = null;
    };

    return dbInstance;
  } catch (err) {
    fallbackMemoryMode = true;
    logDiagnostic('storage', 'error', `Fallo apertura IndexedDB: ${err?.message || err}`);
    return null;
  }
}

export function isUsingFallbackMemory() {
  return fallbackMemoryMode;
}

// ---------- META / PREFERENCIAS ----------
export async function getMeta(key, defaultVal = null) {
  const db = await openDatabase();
  if (!db) {
    return memFallback.meta.has(key) ? memFallback.meta.get(key) : defaultVal;
  }
  const tx = db.transaction('meta', 'readonly');
  const rec = await reqToPromise(tx.objectStore('meta').get(key));
  return rec ? rec.value : defaultVal;
}

export async function setMeta(key, value) {
  const db = await openDatabase();
  if (!db) {
    memFallback.meta.set(key, value);
    return;
  }
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ key, value, updatedAt: new Date().toISOString() });
  await txDone(tx);
}

export async function loadPrefs() {
  const stored = await getMeta('prefs', null);
  if (stored && typeof stored === 'object') {
    return {
      roomCode: sanitizeRoomCode(stored.roomCode || 'hacia-puerto-montt'),
      userAlias: String(stored.userAlias || 'Lizardo').trim() || 'Lizardo',
      activeMapKey: String(stored.activeMapKey || 'google_streets'),
      sortByDistance: Boolean(stored.sortByDistance),
      customOfflineTileUrl: String(stored.customOfflineTileUrl || '').trim(),
      gpsConfig: clampGpsConfig(stored.gpsConfig || DEFAULT_GPS_CONFIG)
    };
  }
  return {
    roomCode: 'hacia-puerto-montt',
    userAlias: 'Lizardo',
    activeMapKey: 'google_streets',
    sortByDistance: false,
    customOfflineTileUrl: '',
    gpsConfig: { ...DEFAULT_GPS_CONFIG }
  };
}

export async function savePrefs(prefs) {
  const clean = {
    roomCode: sanitizeRoomCode(prefs.roomCode),
    userAlias: String(prefs.userAlias || 'Lizardo').trim() || 'Lizardo',
    activeMapKey: String(prefs.activeMapKey || 'google_streets'),
    sortByDistance: Boolean(prefs.sortByDistance),
    customOfflineTileUrl: String(prefs.customOfflineTileUrl || '').trim(),
    gpsConfig: clampGpsConfig(prefs.gpsConfig)
  };
  await setMeta('prefs', clean);
  return clean;
}

// ---------- MIGRACIÓN AUTOMÁTICA SIN PÉRDIDAS DESDE v12 localStorage ----------
export async function migrateLegacyLocalStorage() {
  const alreadyMigrated = await getMeta('migrated_v12_localstorage', false);
  if (alreadyMigrated) return { migratedRooms: 0, migratedPois: 0, skipped: true };

  let migratedRooms = 0;
  let migratedPois = 0;

  try {
    const rawPrefs = localStorage.getItem(LEGACY_PREFS_KEY);
    if (rawPrefs) {
      const legacyPrefs = JSON.parse(rawPrefs);
      const existingPrefs = await getMeta('prefs', null);
      if (!existingPrefs && legacyPrefs && typeof legacyPrefs === 'object') {
        await savePrefs(legacyPrefs);
      }
    }

    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LEGACY_CACHE_PREFIX)) keys.push(k);
    }

    for (const k of keys) {
      const roomCode = sanitizeRoomCode(k.slice(LEGACY_CACHE_PREFIX.length));
      const rawData = localStorage.getItem(k);
      if (!rawData) continue;

      let parsed;
      try {
        parsed = JSON.parse(rawData);
      } catch {
        continue;
      }

      if (!parsed || typeof parsed !== 'object') continue;
      const entries = Array.isArray(parsed) ? parsed : Object.values(parsed);
      const currentRoomMap = await getAllParadasByRoom(roomCode);
      const toPut = [];

      for (const item of entries) {
        const { poi } = normalizePoi(item, { preserveUpdatedAt: true });
        if (!poi) continue;
        const existing = currentRoomMap[poi.id];
        if (!existing || getPoiTimestampMs(poi) > getPoiTimestampMs(existing)) {
          toPut.push(poi);
        }
      }

      if (toPut.length > 0) {
        await putParadasBulk(roomCode, toPut);
        migratedRooms++;
        migratedPois += toPut.length;
      }
    }

    await setMeta('migrated_v12_localstorage', true);
    if (migratedPois > 0) {
      logDiagnostic('storage', 'info', `Migración v12 completada: ${migratedPois} paradas en ${migratedRooms} rutas.`);
    }
  } catch (err) {
    logDiagnostic('storage', 'error', `Error migración v12: ${err?.message || err}`);
  }

  return { migratedRooms, migratedPois, skipped: false };
}

// ---------- PARADAS ----------
export async function getAllParadasByRoom(roomCode) {
  const map = {};
  const db = await openDatabase();
  if (!db) {
    for (const rec of memFallback.paradas.values()) {
      if (rec.roomCode === roomCode) map[rec.data.id] = rec.data;
    }
    return map;
  }

  const tx = db.transaction('paradas', 'readonly');
  const index = tx.objectStore('paradas').index('roomCode');
  const rows = await reqToPromise(index.getAll(roomCode));
  for (const row of rows) {
    if (row && row.data && row.data.id) {
      map[row.data.id] = row.data;
    }
  }
  return map;
}

export async function countAllParadas() {
  const db = await openDatabase();
  if (!db) return memFallback.paradas.size;
  const tx = db.transaction('paradas', 'readonly');
  return reqToPromise(tx.objectStore('paradas').count());
}

export async function putParada(roomCode, poi) {
  const record = {
    storageKey: makeParadaKey(roomCode, poi.id),
    roomCode,
    id: poi.id,
    updatedAtMs: getPoiTimestampMs(poi),
    data: poi
  };
  const db = await openDatabase();
  if (!db) {
    memFallback.paradas.set(record.storageKey, record);
    return;
  }
  const tx = db.transaction('paradas', 'readwrite');
  tx.objectStore('paradas').put(record);
  await txDone(tx);
}

export async function putParadasBulk(roomCode, pois) {
  if (!Array.isArray(pois) || pois.length === 0) return;
  const db = await openDatabase();
  if (!db) {
    for (const poi of pois) {
      const k = makeParadaKey(roomCode, poi.id);
      memFallback.paradas.set(k, {
        storageKey: k, roomCode, id: poi.id, updatedAtMs: getPoiTimestampMs(poi), data: poi
      });
    }
    return;
  }
  const tx = db.transaction('paradas', 'readwrite');
  const store = tx.objectStore('paradas');
  for (const poi of pois) {
    store.put({
      storageKey: makeParadaKey(roomCode, poi.id),
      roomCode,
      id: poi.id,
      updatedAtMs: getPoiTimestampMs(poi),
      data: poi
    });
  }
  await txDone(tx);
}

export async function deleteParadaLocal(roomCode, poiId) {
  const key = makeParadaKey(roomCode, poiId);
  const db = await openDatabase();
  if (!db) {
    memFallback.paradas.delete(key);
    return;
  }
  const tx = db.transaction('paradas', 'readwrite');
  tx.objectStore('paradas').delete(key);
  await txDone(tx);
}

// ---------- COLA DE SINCRONIZACIÓN (con deduplicación) ----------
export async function getPendingOperations(roomCode = null) {
  const db = await openDatabase();
  let rows = [];
  if (!db) {
    rows = Array.from(memFallback.syncQueue.values());
  } else {
    const tx = db.transaction('syncQueue', 'readonly');
    rows = roomCode
      ? await reqToPromise(tx.objectStore('syncQueue').index('roomCode').getAll(roomCode))
      : await reqToPromise(tx.objectStore('syncQueue').getAll());
  }

  return rows
    .filter(op => op && op.status !== 'synced' && (!roomCode || op.roomCode === roomCode))
    .sort((a, b) => (a.updatedAtMs || 0) - (b.updatedAtMs || 0));
}

export async function enqueueSyncOperation(roomCode, poiId, type, data) {
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const existingOps = (await getPendingOperations(roomCode)).filter(op => op.poiId === poiId);

  const db = await openDatabase();
  let finalOp = {
    opId: generateOpId(),
    roomCode,
    poiId,
    type, // 'create' | 'update' | 'delete'
    data: data ? { ...data } : null,
    modifiedAt: data?.updatedAt || nowIso,
    updatedAtMs: typeof data?.updatedAtMs === 'number' ? data.updatedAtMs : nowMs,
    status: 'pending',
    attempts: 0,
    lastError: null
  };

  // Deduplicación de operaciones sobre la misma parada antes de subir a Firebase
  const toDeleteIds = [];
  let cancelAll = false;

  for (const prev of existingOps) {
    toDeleteIds.push(prev.opId);
    if (prev.type === 'create' && type === 'update') {
      finalOp.type = 'create';
    } else if (prev.type === 'create' && type === 'delete') {
      cancelAll = true;
    }
  }

  if (!db) {
    for (const id of toDeleteIds) memFallback.syncQueue.delete(id);
    if (!cancelAll) memFallback.syncQueue.set(finalOp.opId, finalOp);
    return cancelAll ? null : finalOp;
  }

  const tx = db.transaction('syncQueue', 'readwrite');
  const store = tx.objectStore('syncQueue');
  for (const id of toDeleteIds) store.delete(id);
  if (!cancelAll) store.put(finalOp);
  await txDone(tx);

  return cancelAll ? null : finalOp;
}

export async function updateSyncOperationStatus(opId, status, lastError = null, incrementAttempts = false) {
  const db = await openDatabase();
  if (!db) {
    const existing = memFallback.syncQueue.get(opId);
    if (!existing) return;
    if (status === 'synced') {
      memFallback.syncQueue.delete(opId);
      return;
    }
    existing.status = status;
    existing.lastError = lastError;
    if (incrementAttempts) existing.attempts = (existing.attempts || 0) + 1;
    return;
  }

  const tx = db.transaction('syncQueue', 'readwrite');
  const store = tx.objectStore('syncQueue');
  const existing = await reqToPromise(store.get(opId));
  if (!existing) return;

  if (status === 'synced') {
    store.delete(opId);
  } else {
    existing.status = status;
    existing.lastError = lastError ? String(lastError).slice(0, 180) : null;
    if (incrementAttempts) existing.attempts = (existing.attempts || 0) + 1;
    store.put(existing);
  }
  await txDone(tx);
}

export async function resetFailedOperations() {
  const ops = await getPendingOperations();
  const db = await openDatabase();
  if (!db) {
    for (const op of ops) {
      if (op.status === 'failed' || op.status === 'syncing') {
        op.status = 'pending';
        op.lastError = null;
      }
    }
    return ops.length;
  }
  const tx = db.transaction('syncQueue', 'readwrite');
  const store = tx.objectStore('syncQueue');
  let count = 0;
  for (const op of ops) {
    if (op.status === 'failed' || op.status === 'syncing') {
      op.status = 'pending';
      op.lastError = null;
      store.put(op);
      count++;
    }
  }
  await txDone(tx);
  return count;
}

// ---------- FOTOGRAFÍAS LOCALES COMPRIMIDAS ----------
export async function savePhoto(photoObj) {
  const db = await openDatabase();
  if (!db) {
    memFallback.photos.set(photoObj.photoId, photoObj);
    return;
  }
  const tx = db.transaction('photos', 'readwrite');
  tx.objectStore('photos').put(photoObj);
  await txDone(tx);
}

export async function getPhoto(photoId) {
  const db = await openDatabase();
  if (!db) return memFallback.photos.get(photoId) || null;
  const tx = db.transaction('photos', 'readonly');
  return (await reqToPromise(tx.objectStore('photos').get(photoId))) || null;
}

export async function getPhotosByPoi(poiId) {
  const db = await openDatabase();
  if (!db) {
    return Array.from(memFallback.photos.values()).filter(p => p.poiId === poiId);
  }
  const tx = db.transaction('photos', 'readonly');
  return await reqToPromise(tx.objectStore('photos').index('poiId').getAll(poiId));
}

export async function deletePhoto(photoId) {
  const db = await openDatabase();
  if (!db) {
    memFallback.photos.delete(photoId);
    return;
  }
  const tx = db.transaction('photos', 'readwrite');
  tx.objectStore('photos').delete(photoId);
  await txDone(tx);
}

export async function deletePhotosByPoi(poiId) {
  const photos = await getPhotosByPoi(poiId);
  if (!photos.length) return;
  const db = await openDatabase();
  if (!db) {
    for (const p of photos) memFallback.photos.delete(p.photoId);
    return;
  }
  const tx = db.transaction('photos', 'readwrite');
  const store = tx.objectStore('photos');
  for (const p of photos) store.delete(p.photoId);
  await txDone(tx);
}

export async function getPhotosSummary() {
  const db = await openDatabase();
  const rows = !db
    ? Array.from(memFallback.photos.values())
    : await reqToPromise(db.transaction('photos', 'readonly').objectStore('photos').getAll());
  const totalBytes = rows.reduce((sum, r) => sum + (Number(r?.sizeBytes) || 0), 0);
  return { count: rows.length, totalBytes };
}

// ---------- LOGS DE DIAGNÓSTICO ----------
export async function appendLogEntry(entry) {
  const db = await openDatabase();
  if (!db) {
    memFallback.logs.unshift(entry);
    if (memFallback.logs.length > MAX_LOG_RECORDS) memFallback.logs.length = MAX_LOG_RECORDS;
    return;
  }
  const tx = db.transaction('logs', 'readwrite');
  const store = tx.objectStore('logs');
  store.put(entry);
  const all = await reqToPromise(store.getAll());
  if (all.length > MAX_LOG_RECORDS) {
    all.sort((a, b) => Date.parse(a.ts || 0) - Date.parse(b.ts || 0));
    const excess = all.length - MAX_LOG_RECORDS;
    for (let i = 0; i < excess; i++) {
      store.delete(all[i].id);
    }
  }
  await txDone(tx);
}

export async function loadLogEntries() {
  const db = await openDatabase();
  if (!db) return [...memFallback.logs];
  const tx = db.transaction('logs', 'readonly');
  const rows = await reqToPromise(tx.objectStore('logs').getAll());
  return rows.sort((a, b) => Date.parse(b.ts || 0) - Date.parse(a.ts || 0));
}

export async function clearLogEntries() {
  const db = await openDatabase();
  if (!db) {
    memFallback.logs.length = 0;
    return;
  }
  const tx = db.transaction('logs', 'readwrite');
  tx.objectStore('logs').clear();
  await txDone(tx);
}

export async function getStorageEstimate() {
  const photoStats = await getPhotosSummary();
  const totalParadas = await countAllParadas();
  const pendingOps = (await getPendingOperations()).length;

  let usageBytes = null;
  let quotaBytes = null;
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? null;
      quotaBytes = est.quota ?? null;
    } catch {}
  }

  return {
    engine: fallbackMemoryMode ? 'Memoria temporal (IndexedDB bloqueado)' : 'IndexedDB',
    totalParadas,
    pendingOps,
    photoCount: photoStats.count,
    photoBytes: photoStats.totalBytes,
    usageBytes,
    quotaBytes
  };
}
