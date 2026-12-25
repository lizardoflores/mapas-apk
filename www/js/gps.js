// =========================================================================
// Paradas en Ruta v13 — Gestión inteligente de GPS y ahorro energético
// Estados: active | searching | imprecise | lost | available
// =========================================================================

import {
  DEFAULT_GPS_CONFIG,
  calcBearingDeg,
  calcDistanceKm,
  clampGpsConfig,
  headingToCardinal,
  headingToSentido,
  logDiagnostic
} from './utils.js';

export const GPS_STATE_META = {
  active: { label: 'GPS activo', dotClass: 'ok' },
  searching: { label: 'Buscando GPS', dotClass: 'warn' },
  imprecise: { label: 'Señal imprecisa', dotClass: 'warn' },
  lost: { label: 'Señal perdida', dotClass: 'err' },
  available: { label: 'Ubicación disponible', dotClass: 'ok-soft' }
};

let config = { ...DEFAULT_GPS_CONFIG };
let watchId = null;
let watchdogTimer = null;
let recoverTimer = null;
let modeTimer = null;

let isPaused = false;
let permissionDenied = false;
let isStationaryMode = false;
let watchProfile = 'high'; // 'high' | 'eco'
let recoverAttempt = 0;

let state = 'searching';
let lastErrorMsg = null;

let currentPos = null;       // { lat, lng, accuracy, speed, heading, ts }
let previousStablePos = null;
let estimatedHeading = null; // grados [0..360)
let lastFixAtMs = 0;
let lastMovementAtMs = 0;
let lastEmitAtMs = 0;
let lastEmitPos = null;

const listeners = new Set();

export function configureGps(newCfg) {
  config = clampGpsConfig(newCfg);
  if (!isPaused && watchId !== null && !permissionDenied) {
    restartWatch(isStationaryMode ? 'eco' : 'high');
  }
}

export function getGpsConfig() {
  return { ...config };
}

export function onGpsUpdate(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function getGpsSnapshot() {
  return {
    state,
    meta: GPS_STATE_META[state] || GPS_STATE_META.searching,
    pos: currentPos ? { ...currentPos } : null,
    heading: estimatedHeading,
    headingCardinal: estimatedHeading !== null ? headingToCardinal(estimatedHeading) : '',
    estimatedSentido: estimatedHeading !== null ? headingToSentido(estimatedHeading) : null,
    accuracy: currentPos?.accuracy ?? null,
    speedMs: currentPos?.speed ?? null,
    lastFixAtMs,
    isStationaryMode,
    isPaused,
    permissionDenied,
    lastErrorMsg
  };
}

function emit(force = false) {
  const now = Date.now();
  const minInterval = isStationaryMode ? 5500 : 1200;
  if (!force && now - lastEmitAtMs < minInterval) {
    return;
  }
  lastEmitAtMs = now;
  const snap = getGpsSnapshot();
  for (const cb of listeners) {
    try { cb(snap); } catch {}
  }
}

function setState(nextState, forceEmit = false) {
  if (state !== nextState) {
    state = nextState;
    forceEmit = true;
  }
  emit(forceEmit);
}

function clearTimers() {
  clearTimeout(watchdogTimer);
  clearTimeout(recoverTimer);
  clearTimeout(modeTimer);
  watchdogTimer = null;
  recoverTimer = null;
  modeTimer = null;
}

function stopWatcherOnly() {
  if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
    try { navigator.geolocation.clearWatch(watchId); } catch {}
  }
  watchId = null;
}

function scheduleWatchdog() {
  clearTimeout(watchdogTimer);
  if (isPaused || permissionDenied) return;

  const timeoutMs = (isStationaryMode ? config.signalLossSec * 2 : config.signalLossSec) * 1000;
  watchdogTimer = setTimeout(() => {
    if (isPaused || permissionDenied) return;
    if (currentPos && isStationaryMode) {
      // En modo detenido se mantiene ubicación disponible sin marcar pérdida falsa
      setState('available', true);
      scheduleWatchdog();
      return;
    }
    lastErrorMsg = 'Sin actualizaciones recientes de GPS.';
    logDiagnostic('gps', 'warn', `Watchdog GPS: sin señal durante ${Math.round(timeoutMs / 1000)}s.`);
    setState('lost', true);
    scheduleRecovery();
  }, timeoutMs);
}

function scheduleRecovery() {
  clearTimeout(recoverTimer);
  if (isPaused || permissionDenied) return;
  const delayMs = Math.min(30000, 4000 * Math.pow(1.6, recoverAttempt));
  recoverAttempt = Math.min(recoverAttempt + 1, 5);
  recoverTimer = setTimeout(() => {
    if (!isPaused && !permissionDenied) {
      logDiagnostic('gps', 'info', 'Reintentando recuperación automática de GPS.');
      startWatch(currentPos ? 'high' : 'high');
    }
  }, delayMs);
}

function scheduleStationaryCheck() {
  clearTimeout(modeTimer);
  if (isPaused || permissionDenied) return;
  modeTimer = setTimeout(() => {
    if (isPaused || !currentPos) return;
    const idleMs = Date.now() - lastMovementAtMs;
    if (idleMs >= config.stationaryDelaySec * 1000 && !isStationaryMode) {
      isStationaryMode = true;
      logDiagnostic('gps', 'info', 'Vehículo detenido: GPS en perfil ahorro.');
      restartWatch('eco');
      if (state === 'active') {
        setState('available', true);
      } else {
        emit(true);
      }
    }
  }, config.stationaryDelaySec * 1000 + 500);
}

function handlePosition(geoPos) {
  recoverAttempt = 0;
  lastErrorMsg = null;

  const { latitude, longitude, accuracy, heading, speed } = geoPos.coords;
  const acc = Number.isFinite(accuracy) ? accuracy : 999;
  const now = Date.now();
  const isFirstFix = !currentPos;
  const ageSincePrevMs = lastFixAtMs ? (now - lastFixAtMs) : Infinity;

  // Filtrar fix extremadamente impreciso SOLO si ya existe un fix mucho más fiable y reciente
  if (!isFirstFix && acc > config.accuracyRejectMeters && currentPos.accuracy <= config.accuracyWarningMeters && ageSincePrevMs < 45000) {
    scheduleWatchdog();
    return;
  }

  const moveMeters = currentPos
    ? calcDistanceKm(currentPos.lat, currentPos.lng, latitude, longitude) * 1000
    : Infinity;

  const speedVal = (typeof speed === 'number' && Number.isFinite(speed) && speed >= 0) ? speed : null;
  const isMovingSignal = (speedVal !== null && speedVal >= 1.5) || moveMeters >= Math.max(config.minMoveMeters, 15);

  if (isFirstFix || isMovingSignal) {
    lastMovementAtMs = now;
    if (isStationaryMode && !isFirstFix && moveMeters >= 20) {
      isStationaryMode = false;
      logDiagnostic('gps', 'info', 'Movimiento detectado: GPS en alta precisión.');
      restartWatch('high');
    }
  }

  // Estimación de rumbo confiable: sensor heading primero, o vector entre fixes estables
  let nextHeading = estimatedHeading;
  if (typeof heading === 'number' && Number.isFinite(heading) && heading >= 0 && heading <= 360 && (speedVal === null || speedVal >= 1.5)) {
    nextHeading = heading;
  } else if (previousStablePos && acc <= config.accuracyWarningMeters * 1.5) {
    const distM = calcDistanceKm(previousStablePos.lat, previousStablePos.lng, latitude, longitude) * 1000;
    const dtSec = Math.max(1, (now - previousStablePos.ts) / 1000);
    const estSpeed = distM / dtSec;
    if (distM >= 22 && estSpeed >= 2.2) {
      nextHeading = calcBearingDeg(previousStablePos.lat, previousStablePos.lng, latitude, longitude);
    }
  }

  if (acc <= config.accuracyWarningMeters * 1.5 && (!previousStablePos || calcDistanceKm(previousStablePos.lat, previousStablePos.lng, latitude, longitude) * 1000 >= 22)) {
    previousStablePos = { lat: latitude, lng: longitude, ts: now };
  }

  estimatedHeading = nextHeading;
  lastFixAtMs = now;

  // Ignorar micro-jitter visual cuando está prácticamente quieto y la precisión no mejoró
  const accImproved = !currentPos || (currentPos.accuracy - acc > 10);
  if (!isFirstFix && moveMeters < config.minMoveMeters && !accImproved) {
    scheduleWatchdog();
    scheduleStationaryCheck();
    if (acc > config.accuracyWarningMeters) {
      setState('imprecise', false);
    } else if (isStationaryMode) {
      setState('available', false);
    } else {
      setState('active', false);
    }
    return;
  }

  currentPos = {
    lat: latitude,
    lng: longitude,
    accuracy: acc,
    speed: speedVal,
    heading: estimatedHeading,
    ts: now
  };

  lastEmitPos = currentPos;
  scheduleWatchdog();
  scheduleStationaryCheck();

  if (acc > config.accuracyWarningMeters) {
    setState('imprecise', isFirstFix);
  } else if (isStationaryMode && !isFirstFix) {
    setState('available', false);
  } else {
    setState('active', isFirstFix);
  }
}

function handleError(err) {
  const code = err?.code;
  if (code === 1) {
    // PERMISSION_DENIED
    permissionDenied = true;
    stopWatcherOnly();
    clearTimers();
    lastErrorMsg = 'Permiso de ubicación denegado por el usuario o sistema.';
    logDiagnostic('gps', 'error', 'Permiso GPS denegado.');
    setState(currentPos ? 'available' : 'lost', true);
    return;
  }

  if (code === 2) {
    lastErrorMsg = 'Señal GPS no disponible.';
  } else if (code === 3) {
    lastErrorMsg = 'Tiempo de espera GPS agotado.';
  } else {
    lastErrorMsg = err?.message || 'Error desconocido de GPS.';
  }

  logDiagnostic('gps', 'warn', `Error GPS (${code ?? 'n/a'}): ${lastErrorMsg}`);
  setState(currentPos ? 'available' : 'lost', true);
  scheduleRecovery();
}

function startWatch(profile = 'high') {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    lastErrorMsg = 'Geolocalización no soportada en este dispositivo.';
    logDiagnostic('gps', 'error', lastErrorMsg);
    setState('lost', true);
    return;
  }
  if (permissionDenied) return;

  stopWatcherOnly();
  watchProfile = profile;

  const opts = profile === 'eco'
    ? { enableHighAccuracy: false, timeout: 20000, maximumAge: 15000 }
    : { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 };

  try {
    watchId = navigator.geolocation.watchPosition(handlePosition, handleError, opts);
    scheduleWatchdog();
  } catch (err) {
    logDiagnostic('gps', 'error', `Fallo iniciando watchPosition: ${err?.message || err}`);
    setState(currentPos ? 'available' : 'lost', true);
  }
}

function restartWatch(profile) {
  if (isPaused || permissionDenied) return;
  if (watchProfile === profile && watchId !== null) return;
  startWatch(profile);
}

export function initGps(initialConfig) {
  if (initialConfig) config = clampGpsConfig(initialConfig);
  permissionDenied = false;
  isPaused = false;
  isStationaryMode = false;
  lastMovementAtMs = Date.now();
  setState(currentPos ? 'available' : 'searching', true);
  startWatch('high');
}

export function pauseGps() {
  if (isPaused) return;
  isPaused = true;
  stopWatcherOnly();
  clearTimers();
  if (currentPos) {
    setState('available', true);
  }
}

export function resumeGps() {
  if (!isPaused) return;
  isPaused = false;
  if (permissionDenied) return;
  recoverAttempt = 0;
  setState(currentPos ? 'available' : 'searching', true);
  startWatch('high');
}

export function requestImmediateRefresh() {
  if (typeof navigator === 'undefined' || !navigator.geolocation || permissionDenied) return;
  navigator.geolocation.getCurrentPosition(handlePosition, handleError, {
    enableHighAccuracy: true,
    timeout: 12000,
    maximumAge: 0
  });
}

export function getLastEmitInfo() {
  return { lastFixAtMs, lastEmitAtMs, lastEmitPos };
}
