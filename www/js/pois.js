// =========================================================================
// Paradas en Ruta v13 — Dominio de paradas (CRUD, filtros, fotos locales)
// =========================================================================

import {
  calcDistanceKm,
  compressImageFile,
  generateId,
  getActiveServiceLabels,
  logDiagnostic,
  normalizePoi,
  normalizeSentido,
  normalizeServices,
  normalizeTextKey,
  validateCoords
} from './utils.js';
import {
  deleteParadaLocal,
  deletePhoto,
  deletePhotosByPoi,
  enqueueSyncOperation,
  getAllParadasByRoom,
  getPhoto,
  getPhotosByPoi,
  putParada,
  putParadasBulk,
  savePhoto
} from './storage.js';
import { processSyncQueue } from './firebase.js';

export function matchesSearchQuery(poi, q) {
  if (!q) return true;
  const normQ = normalizeTextKey(q);
  const serviceText = getActiveServiceLabels(poi.servicios).join(' ');
  return (
    normalizeTextKey(poi.lugar).includes(normQ) ||
    String(poi.km ?? '').includes(normQ) ||
    normalizeTextKey(poi.tipoParada).includes(normQ) ||
    normalizeTextKey(poi.referencia || '').includes(normQ) ||
    normalizeTextKey(poi.establecimiento || '').includes(normQ) ||
    normalizeTextKey(serviceText).includes(normQ) ||
    normalizeTextKey(poi.serviciosAdicionales || '').includes(normQ)
  );
}

export function filterPois(poisMap, filters, currentPos = null, sortByDistance = false) {
  const {
    tipo = 'TODOS',
    sentido = 'TODOS',
    estado = 'TODOS',
    servicios = [],
    search = ''
  } = filters || {};

  const reqServices = Array.isArray(servicios) ? servicios.filter(Boolean) : [];
  const q = String(search || '').trim();

  const items = Object.values(poisMap || {})
    .filter(p => {
      if (!p) return false;
      if (tipo !== 'TODOS' && p.tipoParada !== tipo) return false;
      if (sentido !== 'TODOS' && p.sentido !== sentido) return false;
      if (estado !== 'TODOS') {
        const isVerif = p.estadoInfo === 'verificada';
        if (estado === 'verificada' && !isVerif) return false;
        if (estado === 'pendiente' && isVerif) return false;
      }
      if (reqServices.length > 0) {
        const sv = p.servicios || {};
        if (!reqServices.every(k => Boolean(sv[k]))) return false;
      }
      return matchesSearchQuery(p, q);
    })
    .map(p => ({
      ...p,
      _distKm: currentPos ? calcDistanceKm(currentPos.lat, currentPos.lng, p.lat, p.lng) : null
    }));

  if (sortByDistance && currentPos) {
    items.sort((a, b) => (a._distKm ?? 99999) - (b._distKm ?? 99999));
  } else {
    items.sort((a, b) => (Number(a.km) || 0) - (Number(b.km) || 0));
  }

  return items;
}

export async function createOrUpdatePoi({
  roomCode,
  existingPoi = null,
  formData,
  userAlias,
  currentPoisMap
}) {
  const coords = validateCoords(formData.lat, formData.lng);
  if (!coords) throw new Error('Coordenadas GPS inválidas.');

  const lugar = String(formData.lugar || '').trim();
  if (!lugar) throw new Error('El campo LUGAR es obligatorio.');

  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const isEdit = Boolean(existingPoi && existingPoi.id);
  const id = isEdit ? existingPoi.id : generateId();

  const estadoInfo = formData.estadoInfo === 'verificada' ? 'verificada' : 'pendiente';
  let ultimaVerificacion = existingPoi?.ultimaVerificacion || null;
  if (estadoInfo === 'verificada') {
    if (!isEdit || existingPoi.estadoInfo !== 'verificada' || formData.touchVerificacion) {
      ultimaVerificacion = nowIso;
    }
  } else {
    ultimaVerificacion = null;
  }

  const draft = {
    id,
    lugar,
    tipoParada: formData.tipoParada || 'Otro',
    km: formData.km === '' || formData.km === null || formData.km === undefined ? 0 : Number(formData.km),
    lat: coords.lat,
    lng: coords.lng,
    gps: `${coords.lat}, ${coords.lng}`,
    sentido: normalizeSentido(formData.sentido, 'Norte-Sur'),
    author: isEdit ? (existingPoi.author || userAlias) : userAlias,
    createdAt: isEdit ? (existingPoi.createdAt || nowIso) : nowIso,
    updatedAt: nowIso,
    updatedAtMs: nowMs,
    updatedBy: userAlias,
    referencia: String(formData.referencia || '').trim(),
    establecimiento: String(formData.establecimiento || '').trim(),
    servicios: normalizeServices(formData.servicios),
    serviciosAdicionales: String(formData.serviciosAdicionales || '').trim(),
    observaciones: String(formData.observaciones || '').trim(),
    estadoInfo,
    ultimaVerificacion,
    photoIds: Array.isArray(formData.photoIds) ? formData.photoIds.slice(0, 3) : (existingPoi?.photoIds || [])
  };

  const { poi, error } = normalizePoi(draft, {
    userAlias,
    preserveUpdatedAt: true,
    generateMissingId: false
  });
  if (error || !poi) throw new Error(error || 'Datos de parada inválidos.');

  await putParada(roomCode, poi);
  await enqueueSyncOperation(roomCode, poi.id, isEdit ? 'update' : 'create', poi);
  currentPoisMap[poi.id] = poi;

  // Intentar sincronizar sin bloquear la interfaz si no hay señal
  processSyncQueue().catch(() => {});
  return { poi, isEdit };
}

export async function removePoi({ roomCode, poiId, currentPoisMap }) {
  delete currentPoisMap[poiId];
  await deleteParadaLocal(roomCode, poiId);
  await deletePhotosByPoi(poiId).catch(() => {});
  await enqueueSyncOperation(roomCode, poiId, 'delete', null);
  processSyncQueue().catch(() => {});
}

export async function bulkImportPois(roomCode, poisToSave, poisToUpdate) {
  const all = [...poisToSave, ...poisToUpdate];
  if (!all.length) return;
  await putParadasBulk(roomCode, all);
  for (const poi of poisToSave) {
    await enqueueSyncOperation(roomCode, poi.id, 'create', poi);
  }
  for (const poi of poisToUpdate) {
    await enqueueSyncOperation(roomCode, poi.id, 'update', poi);
  }
  processSyncQueue().catch(() => {});
}

export async function loadRoomPois(roomCode) {
  return await getAllParadasByRoom(roomCode);
}

// Gestión de fotos locales comprimidas (máx 3 por parada, lado mayor 960px, JPEG 0.72)
export async function attachCompressedPhoto(roomCode, poiId, file) {
  const existing = await getPhotosByPoi(poiId);
  if (existing.length >= 3) {
    throw new Error('Máximo 3 fotografías por parada.');
  }
  const compressed = await compressImageFile(file, 960, 0.72);
  const photoId = generateId('photo');
  const photoObj = {
    photoId,
    roomCode,
    poiId,
    mimeType: compressed.mimeType,
    dataUrl: compressed.dataUrl,
    sizeBytes: compressed.sizeBytes,
    width: compressed.width,
    height: compressed.height,
    createdAt: new Date().toISOString()
  };
  await savePhoto(photoObj);
  logDiagnostic('storage', 'info', `Foto local guardada (${Math.round(compressed.sizeBytes / 1024)} KB).`);
  return photoObj;
}

export async function getPoiPhotosLazy(photoIds) {
  if (!Array.isArray(photoIds) || !photoIds.length) return [];
  const results = [];
  for (const id of photoIds) {
    const rec = await getPhoto(id);
    if (rec && rec.dataUrl) results.push(rec);
  }
  return results;
}

export async function removePhotoById(photoId) {
  await deletePhoto(photoId);
}

export function isDuplicatePoi(candidate, existingList) {
  const candName = normalizeTextKey(candidate.lugar);
  for (const ex of existingList) {
    if (ex.id === candidate.id) return { duplicate: true, reason: 'id', match: ex };
    if (ex.sentido === candidate.sentido && normalizeTextKey(ex.lugar) === candName) {
      const distMeters = calcDistanceKm(candidate.lat, candidate.lng, ex.lat, ex.lng) * 1000;
      if (distMeters <= 35) {
        return { duplicate: true, reason: 'location_name', match: ex };
      }
    }
  }
  return { duplicate: false, reason: null, match: null };
}
