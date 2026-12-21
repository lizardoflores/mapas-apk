// =========================================================================
// Paradas en Ruta v13 — Sincronización Firebase Realtime Database + cola offline
// Política de conflictos: Última Modificación Válida (LWW) por updatedAtMs.
// No sobrescribe operaciones locales pendientes aún no confirmadas.
// =========================================================================

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getDatabase, ref, onValue, set, remove } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js';
import {
  getPoiTimestampMs,
  logDiagnostic,
  normalizePoi,
  serializePoiForRemote,
  withTimeout
} from './utils.js';
import {
  deleteParadaLocal,
  getAllParadasByRoom,
  getMeta,
  getPendingOperations,
  putParada,
  putParadasBulk,
  resetFailedOperations,
  setMeta,
  updateSyncOperationStatus
} from './storage.js';

const firebaseConfig = {
  apiKey: "__FIREBASE_API_KEY__",
  authDomain: "mapas-90c5f.firebaseapp.com",
  databaseURL: "https://mapas-90c5f-default-rtdb.firebaseio.com",
  projectId: "mapas-90c5f",
  storageBucket: "mapas-90c5f.firebasestorage.app",
  messagingSenderId: "268220101670",
  appId: "1:268220101670:web:6e7b6c1cf38dbd18fce2e7"
};

const WRITE_TIMEOUT_MS = 10000;

let app = null;
let db = null;
let isFirebaseConnected = false;
let isProcessingQueue = false;
let currentRoomCode = null;
let unsubscribeRoom = null;
let unsubscribeConn = null;
let retryTimer = null;
let listenersBound = false;

const callbacks = {
  onStatusChange: () => {},
  onRoomMerged: () => {},
  onQueueChange: () => {}
};

export function configureSyncCallbacks(cbs) {
  Object.assign(callbacks, cbs);
}

export function getFirebaseState() {
  return {
    initialized: Boolean(db),
    online: typeof navigator !== 'undefined' ? navigator.onLine : false,
    connected: isFirebaseConnected,
    processingQueue: isProcessingQueue
  };
}

function ensureFirebaseInit() {
  if (db) return true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  if (firebaseConfig.apiKey === '__FIREBASE_API_KEY__' || !firebaseConfig.apiKey) {
    logDiagnostic('sync', 'warn', 'Firebase API key no inyectada; operando en modo local offline.');
    return false;
  }
  try {
    app = initializeApp(firebaseConfig);
    db = getDatabase(app);

    const connRef = ref(db, '.info/connected');
    unsubscribeConn = onValue(
      connRef,
      (snap) => {
        isFirebaseConnected = Boolean(snap.val());
        callbacks.onStatusChange(getFirebaseState());
        if (isFirebaseConnected) {
          processSyncQueue();
        }
      },
      (err) => {
        isFirebaseConnected = false;
        logDiagnostic('sync', 'warn', `Error estado conexión Firebase: ${err?.code || err?.message}`);
        callbacks.onStatusChange(getFirebaseState());
      }
    );

    bindConnectivityEvents();
    return true;
  } catch (err) {
    logDiagnostic('sync', 'error', `No se pudo inicializar Firebase: ${err?.message || err}`);
    return false;
  }
}

function bindConnectivityEvents() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  window.addEventListener('online', () => {
    logDiagnostic('sync', 'info', 'Conectividad recuperada; iniciando sincronización pendiente.');
    ensureFirebaseInit();
    if (currentRoomCode && !unsubscribeRoom && db) {
      subscribeRoom(currentRoomCode);
    }
    callbacks.onStatusChange(getFirebaseState());
    processSyncQueue();
  });

  window.addEventListener('offline', () => {
    isFirebaseConnected = false;
    logDiagnostic('sync', 'warn', 'Dispositivo sin conexión; cambios se guardarán localmente.');
    callbacks.onStatusChange(getFirebaseState());
  });
}

// Reconciliación incremental LWW: jamás borra cambios locales pendientes
async function mergeRemoteSnapshot(roomCode, remoteRaw) {
  const remoteObj = (remoteRaw && typeof remoteRaw === 'object') ? remoteRaw : {};
  const localMap = await getAllParadasByRoom(roomCode);
  const pendingOps = await getPendingOperations(roomCode);
  const pendingByPoi = new Map();
  for (const op of pendingOps) {
    pendingByPoi.set(op.poiId, op);
  }

  const toSave = [];
  const toDelete = [];
  const remoteIds = new Set();

  for (const [key, rawItem] of Object.entries(remoteObj)) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const { poi } = normalizePoi({ ...rawItem, id: rawItem.id || key }, { preserveUpdatedAt: true });
    if (!poi) continue;

    remoteIds.add(poi.id);
    const pendingOp = pendingByPoi.get(poi.id);
    const localPoi = localMap[poi.id];
    const remoteTs = getPoiTimestampMs(poi);

    if (pendingOp) {
      // Conservar cambio local pendiente salvo que remoto tenga marca de tiempo estrictamente mayor
      if (pendingOp.type !== 'delete' && remoteTs > (pendingOp.updatedAtMs || 0)) {
        await updateSyncOperationStatus(pendingOp.opId, 'synced');
        toSave.push(poi);
        logDiagnostic('sync', 'info', `Conflicto LWW resuelto con versión remota más reciente (${poi.id}).`);
      }
      continue;
    }

    if (!localPoi) {
      toSave.push(poi);
      continue;
    }

    const localTs = getPoiTimestampMs(localPoi);
    if (remoteTs >= localTs) {
      // Actualizar solo si realmente cambió algún campo relevante
      if (JSON.stringify(serializePoiForRemote(localPoi)) !== JSON.stringify(serializePoiForRemote(poi))) {
        toSave.push(poi);
      }
    }
  }

  // Eliminar localmente solo si estamos conectados al servidor y no existe operación pendiente
  if (isFirebaseConnected) {
    for (const localId of Object.keys(localMap)) {
      if (!remoteIds.has(localId) && !pendingByPoi.has(localId)) {
        toDelete.push(localId);
      }
    }
  }

  if (toSave.length > 0) await putParadasBulk(roomCode, toSave);
  for (const delId of toDelete) {
    await deleteParadaLocal(roomCode, delId);
  }

  const updatedMap = await getAllParadasByRoom(roomCode);
  if (isFirebaseConnected) {
    await setMeta(`lastSyncOk_${roomCode}`, new Date().toISOString());
    await setMeta('lastSyncOk_global', new Date().toISOString());
  }

  callbacks.onRoomMerged(roomCode, updatedMap, {
    addedOrUpdated: toSave.length,
    removed: toDelete.length,
    pendingPreserved: pendingByPoi.size
  });
}

export function subscribeRoom(roomCode) {
  currentRoomCode = roomCode;
  if (unsubscribeRoom) {
    unsubscribeRoom();
    unsubscribeRoom = null;
  }

  bindConnectivityEvents();
  if (!ensureFirebaseInit()) {
    callbacks.onStatusChange(getFirebaseState());
    return false;
  }

  const roomRef = ref(db, `rooms/${roomCode}/paradas`);
  unsubscribeRoom = onValue(
    roomRef,
    async (snapshot) => {
      try {
        await mergeRemoteSnapshot(roomCode, snapshot.val());
        callbacks.onStatusChange(getFirebaseState());
      } catch (err) {
        logDiagnostic('sync', 'error', `Error integrando datos de Firebase: ${err?.message || err}`);
      }
    },
    (error) => {
      logDiagnostic('sync', 'warn', `Listener Firebase en modo local: ${error?.code || error?.message}`);
      callbacks.onStatusChange(getFirebaseState());
    }
  );

  return true;
}

export function detachRoomListener() {
  if (unsubscribeRoom) {
    unsubscribeRoom();
    unsubscribeRoom = null;
  }
}

export function cleanupFirebaseLifecycle() {
  clearTimeout(retryTimer);
  retryTimer = null;
  detachRoomListener();
}

export function resumeFirebaseLifecycle() {
  if (currentRoomCode && !unsubscribeRoom) {
    subscribeRoom(currentRoomCode);
  }
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    processSyncQueue();
  }
}

export async function processSyncQueue(options = {}) {
  const { retryFailed = false } = options;
  if (isProcessingQueue) return { processed: 0, failed: 0, skipped: true };

  if (retryFailed) {
    await resetFailedOperations();
  }

  const pending = await getPendingOperations();
  callbacks.onQueueChange(pending.length);

  if (pending.length === 0) return { processed: 0, failed: 0, skipped: false };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { processed: 0, failed: 0, offline: true };
  }
  if (!ensureFirebaseInit()) {
    return { processed: 0, failed: 0, unavailable: true };
  }

  isProcessingQueue = true;
  callbacks.onStatusChange(getFirebaseState());

  let processed = 0;
  let failed = 0;

  try {
    for (const op of pending) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) break;
      await updateSyncOperationStatus(op.opId, 'syncing');

      try {
        const targetRef = ref(db, `rooms/${op.roomCode}/paradas/${op.poiId}`);
        if (op.type === 'delete') {
          await withTimeout(remove(targetRef), WRITE_TIMEOUT_MS, 'SYNC_TIMEOUT');
        } else {
          const payload = serializePoiForRemote(op.data);
          await withTimeout(set(targetRef, payload), WRITE_TIMEOUT_MS, 'SYNC_TIMEOUT');
          // Reflejar timestamp confirmado localmente sin perder fotos locales
          const localMap = await getAllParadasByRoom(op.roomCode);
          if (localMap[op.poiId]) {
            await putParada(op.roomCode, { ...localMap[op.poiId], updatedAt: payload.updatedAt, updatedAtMs: payload.updatedAtMs });
          }
        }
        await updateSyncOperationStatus(op.opId, 'synced');
        processed++;
      } catch (err) {
        const msg = err?.code || err?.message || 'Error de red';
        await updateSyncOperationStatus(op.opId, 'failed', msg, true);
        logDiagnostic('sync', 'warn', `Operación ${op.type} pendiente (${op.poiId}): ${msg}`);
        failed++;
      }
    }

    if (processed > 0 && failed === 0) {
      const nowIso = new Date().toISOString();
      await setMeta('lastSyncOk_global', nowIso);
      if (currentRoomCode) await setMeta(`lastSyncOk_${currentRoomCode}`, nowIso);
      logDiagnostic('sync', 'info', `Cola sincronizada: ${processed} operaciones confirmadas.`);
    }

    if (failed > 0 && typeof navigator !== 'undefined' && navigator.onLine) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        processSyncQueue();
      }, 20000);
    }
  } finally {
    isProcessingQueue = false;
    const remaining = await getPendingOperations();
    callbacks.onQueueChange(remaining.length);
    callbacks.onStatusChange(getFirebaseState());
  }

  return { processed, failed, skipped: false };
}

export async function getLastSyncInfo(roomCode) {
  const roomSync = roomCode ? await getMeta(`lastSyncOk_${roomCode}`, null) : null;
  const globalSync = await getMeta('lastSyncOk_global', null);
  return { roomSync, globalSync };
}
