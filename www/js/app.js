import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
    import { getDatabase, ref, onValue, set, remove, update } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";
    import { distanciaPorCarreteraKm, estaPorDelante } from "./ruta5-geometry.js";
    import { detectarSentidoAutomatico } from "./sentido-auto.js";
    import { evaluarAlertasProximidad } from "./proximity-alerts.js";
    import {
      esFavorito,
      toggleFavorito,
      esVisitado,
      toggleVisitado,
      descargarDatosViaje,
      cargarDatosViaje,
      encolarCambio,
      obtenerColaPendiente,
      iniciarAutoSync
    } from "./poi-state.js";
    import { alternarPantallaCompleta } from "./fullscreen-mode.js";

    // =========================================================================
    // CONFIGURACIÓN FIREBASE (mapas-90c5f)
    // =========================================================================
    const firebaseConfig = {
      apiKey: "__FIREBASE_API_KEY__",
      authDomain: "mapas-90c5f.firebaseapp.com",
      databaseURL: "https://mapas-90c5f-default-rtdb.firebaseio.com",
      projectId: "mapas-90c5f",
      storageBucket: "mapas-90c5f.firebasestorage.app",
      messagingSenderId: "268220101670",
      appId: "1:268220101670:web:6e7b6c1cf38dbd18fce2e7"
    };

    const app = initializeApp(firebaseConfig);
    const db = getDatabase(app);

    // =========================================================================
    // CAPAS DE MAPA DISPONIBLES (Por defecto: Google Maps Roads)
    // =========================================================================
    const MAP_LAYERS_CONFIG = {
      google_streets: {
        name: 'Google Maps Roads',
        dark: false,
        url: 'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
        options: { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' }
      },
      google_hybrid: {
        name: 'Google Satélite + Calles',
        dark: true,
        url: 'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
        options: { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' }
      },
      google_sat: {
        name: 'Google Satélite Puro',
        dark: true,
        url: 'https://{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
        options: { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' }
      },
      osm: {
        name: 'OpenStreetMap',
        dark: false,
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        options: { maxZoom: 19, attribution: '&copy; OpenStreetMap' }
      },
      esri_sat: {
        name: 'Esri Satélite',
        dark: true,
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        options: { maxZoom: 19, attribution: '&copy; Esri' }
      },
      carto_voyager: {
        name: 'Carto Voyager',
        dark: false,
        url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        options: { maxZoom: 20, subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' }
      },
      carto_dark: {
        name: 'Carto Nocturno',
        dark: true,
        url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        options: { maxZoom: 20, subdomains: 'abcd', attribution: '&copy; OSM &copy; CARTO' }
      },
      opentopo: {
        name: 'OpenTopoMap',
        dark: false,
        url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
        options: { maxZoom: 17, attribution: '&copy; OpenTopoMap' }
      }
    };

    const PRESET_ROOMS = {
      'hacia-puerto-montt': 'Hacia Puerto Montt',
      'hacia-la-serena': 'Hacia La Serena'
    };

    const TIPO_STYLES = {
      'Área de descanso': {
        color: '#16a34a',
        svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 3L4 14h16L12 3z"/><line x1="12" y1="14" x2="12" y2="21"/></svg>'
      },
      'Estación de servicio': {
        color: '#15803d',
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

    // =========================================================================
    // ESTADO Y PREFERENCIAS
    // =========================================================================
    const LOCAL_CACHE_PREFIX = 'paradas_ruta_cache_';
    const PREFS_KEY = 'paradas_ruta_prefs_v6';
    const ONBOARDING_KEY = 'ruta5_ns_onboarding_done_v16';
    const ALIAS_LIST = ['Lizardo', 'Caroli', 'Joaquín', 'Alonso'];
    const FALLBACK_COORDS = { lat: -33.495, lng: -70.713 };

    const urlParams = new URLSearchParams(window.location.search);
    const savedPrefs = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');

    let roomCode = sanitizeRoomCode(urlParams.get('grupo') || savedPrefs.roomCode || 'hacia-puerto-montt');
    let userAlias = ALIAS_LIST.includes(savedPrefs.userAlias) ? savedPrefs.userAlias : 'Lizardo';
    let activeMapKey = MAP_LAYERS_CONFIG[savedPrefs.activeMapKey] ? savedPrefs.activeMapKey : 'google_streets';
    let sortByDistance = Boolean(savedPrefs.sortByDistance);

    let poisMap = {};
    let markerEntriesById = {};
    let activePopupPoiId = null;
    let pendingProgrammaticBack = 0;
    let map = null;
    let currentTileLayer = null;
    let markersLayer = null;
    let userMarker = null;
    let userCircle = null;
    let currentPos = null;
    let currentHeading = null;
    let followGpsMode = true;
    let deleteTargetId = null;
    let soloFavoritos = false;
    let ocultarVisitados = false;
    let currentSpeedMs = null;
    let unsubscribeRoom = null;
    let wakeLockSentinel = null;
    let activeSheetId = null;

    // =========================================================================
    // UTILIDADES NATIVAS (Vibración, Distancias, Formato)
    // =========================================================================
    function haptic(ms = 12) {
      if ('vibrate' in navigator) {
        try { navigator.vibrate(ms); } catch {}
      }
    }

    function sanitizeRoomCode(raw) {
      return String(raw || 'hacia-puerto-montt')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 40) || 'hacia-puerto-montt';
    }

    function getRoomDisplayName(code) {
      return PRESET_ROOMS[code] || code;
    }

    function savePrefs() {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        roomCode, userAlias, activeMapKey, sortByDistance
      }));
    }

    function showToast(msg) {
      const box = document.getElementById('toastBox');
      const el = document.createElement('div');
      el.className = 'toast-msg';
      el.textContent = msg;
      box.innerHTML = '';
      box.appendChild(el);
    }

    function generateId() {
      return 'parada_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    }

    function safeCdata(str) {
      return String(str ?? '').replaceAll(']]>', ']]]]><![CDATA[>');
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function parseGpsString(raw) {
      const parts = String(raw || '').split(',').map(s => Number(s.trim()));
      if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
      const [lat, lng] = parts;
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
      return { lat, lng };
    }

    function calcDistanceKm(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    function formatDistance(km) {
      if (km == null || Number.isNaN(km)) return '';
      if (km < 1) return `${Math.round(km * 1000)} m`;
      if (km < 10) return `${km.toFixed(1)} km`;
      return `${Math.round(km)} km`;
    }

    function updateGpsChip(status, text) {
      const dot = document.getElementById('gpsDot');
      dot.className = 'dot' + (status === 'ok' ? ' ok' : status === 'err' ? ' err' : '');
      document.getElementById('gpsLabel').textContent = text;
    }

    function updateSyncChip(status, text) {
      const dot = document.getElementById('syncDot');
      dot.className = 'dot' + (status === 'ok' ? ' ok' : status === 'err' ? ' err' : '');
      document.getElementById('syncLabel').textContent = text;
    }

    function setFollowMode(enabled) {
      followGpsMode = enabled;
      document.getElementById('centerGpsBtn').classList.toggle('following', enabled);
    }

    function getFilteredList(searchQuery = '') {
      const fTipo = document.getElementById('tipoFilter').value;
      const fSentido = document.getElementById('sentidoFilter').value;
      const q = searchQuery.trim().toLowerCase();

      const items = Object.values(poisMap)
        .filter(p => {
          const matchTipo = fTipo === 'TODOS' || p.tipoParada === fTipo;
          const matchSentido = fSentido === 'TODOS' || p.sentido === fSentido;
          if (!matchTipo || !matchSentido) return false;
          if (soloFavoritos && !esFavorito(p.id)) return false;
          if (ocultarVisitados && esVisitado(p.id)) return false;
          return matchesSearchQuery(p, q);
        })
        .map(p => {
          const distKm = currentPos
            ? distanciaPorCarreteraKm(currentPos.lat, currentPos.lng, p.lat, p.lng)
            : null;
          return { ...p, _distKm: distKm, _fav: esFavorito(p.id), _vis: esVisitado(p.id) };
        });

      if (sortByDistance && currentPos) {
        items.sort((a, b) => (a._distKm ?? 99999) - (b._distKm ?? 99999));
      } else {
        items.sort((a, b) => (Number(a.km) || 0) - (Number(b.km) || 0));
      }

      return items;
    }

    // =========================================================================
    // PANTALLA ACTIVA (Wake Lock API para uso en automóvil)
    // =========================================================================
    async function toggleWakeLock() {
      haptic(15);
      const btn = document.getElementById('wakeLockBtn');
      if (!('wakeLock' in navigator)) {
        showToast('Tu navegador no soporta bloqueo de reposo.');
        return;
      }

      if (wakeLockSentinel) {
        try { await wakeLockSentinel.release(); } catch {}
        wakeLockSentinel = null;
        btn.classList.remove('active');
        showToast('Reposo de pantalla normal.');
      } else {
        try {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          btn.classList.add('active');
          showToast('Pantalla activa activada.');
          wakeLockSentinel.addEventListener('release', () => {
            wakeLockSentinel = null;
            btn.classList.remove('active');
          });
        } catch {
          showToast('No se pudo mantener pantalla activa.');
        }
      }
    }

    document.addEventListener('visibilitychange', async () => {
      if (document.visibilityState === 'visible' && document.getElementById('wakeLockBtn').classList.contains('active') && !wakeLockSentinel) {
        try {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
        } catch {}
      }
    });

    // =========================================================================
    // SINCRONIZACIÓN TIEMPO REAL (Firebase + Caché Offline)
    // =========================================================================
    function loadLocalCache() {
      try {
        const cached = localStorage.getItem(LOCAL_CACHE_PREFIX + roomCode);
        poisMap = cached ? JSON.parse(cached) : {};
      } catch {
        poisMap = {};
      }
      refreshUI();
    }

    function saveLocalCache() {
      try {
        localStorage.setItem(LOCAL_CACHE_PREFIX + roomCode, JSON.stringify(poisMap));
      } catch {}
    }

    function connectToRoom(newRoomCode) {
      roomCode = sanitizeRoomCode(newRoomCode);
      savePrefs();

      const newUrl = new URL(window.location);
      newUrl.searchParams.set('grupo', roomCode);
      window.history.replaceState({}, '', newUrl);

      loadLocalCache();

      if (unsubscribeRoom) unsubscribeRoom();
      const labelName = getRoomDisplayName(roomCode);
      updateSyncChip('wait', `${labelName}...`);

      const roomRef = ref(db, `rooms/${roomCode}/paradas`);
      unsubscribeRoom = onValue(
        roomRef,
        (snapshot) => {
          poisMap = snapshot.val() || {};
          saveLocalCache();
          refreshUI();
          updateSyncChip('ok', `${labelName} (${Object.keys(poisMap).length})`);
        },
        (error) => {
          if (Object.keys(poisMap).length === 0) {
            const pack = cargarDatosViaje(roomCode);
            if (pack && Array.isArray(pack.pois) && pack.pois.length > 0) {
              poisMap = {};
              pack.pois.forEach(p => { if (p && p.id) poisMap[p.id] = p; });
              refreshUI();
            }
          }
          updateSyncChip('err', `${labelName} (${Object.keys(poisMap).length})`);
          showToast(`Sin conexión nube: ${error.code || 'modo local'}`);
        }
      );
    }

    async function persistParada(parada) {
      poisMap[parada.id] = parada;
      saveLocalCache();
      refreshUI();

      if (!navigator.onLine) {
        encolarCambio({ tipo: 'upsert', roomId: roomCode, poi: parada });
        updateOfflineSyncStatus();
        showToast('Guardado offline (se sincronizará al volver conexión).');
        return;
      }
      try {
        await set(ref(db, `rooms/${roomCode}/paradas/${parada.id}`), parada);
      } catch (err) {
        encolarCambio({ tipo: 'upsert', roomId: roomCode, poi: parada });
        updateOfflineSyncStatus();
        showToast(`Guardado local (sin red: ${err.code || 'offline'}).`);
      }
    }

    async function deleteParadaById(id) {
      delete poisMap[id];
      saveLocalCache();
      refreshUI();

      if (!navigator.onLine) {
        encolarCambio({ tipo: 'delete', roomId: roomCode, poiId: id });
        updateOfflineSyncStatus();
        showToast('Eliminado offline (se sincronizará al volver conexión).');
        return;
      }
      try {
        await remove(ref(db, `rooms/${roomCode}/paradas/${id}`));
      } catch {
        encolarCambio({ tipo: 'delete', roomId: roomCode, poiId: id });
        updateOfflineSyncStatus();
        showToast('Eliminado local (sin conexión a la nube).');
      }
    }

    // =========================================================================
    // MAPA LEAFLET, MARCADORES NATIVOS Y HUD PRÓXIMA PARADA
    // =========================================================================
    function setMapBaseLayer(layerKey) {
      const cfg = MAP_LAYERS_CONFIG[layerKey] || MAP_LAYERS_CONFIG.google_streets;
      activeMapKey = layerKey;
      savePrefs();

      document.body.classList.toggle('dark-ui', Boolean(cfg.dark));
      document.getElementById('themeColorMeta').setAttribute('content', cfg.dark ? '#0f172a' : '#15803d');

      if (currentTileLayer) {
        map.removeLayer(currentTileLayer);
      }
      currentTileLayer = L.tileLayer(cfg.url, cfg.options).addTo(map);
    }

    function initMap() {
      map = L.map('map', {
        zoomControl: false,
        tapTolerance: 18
      }).setView([FALLBACK_COORDS.lat, FALLBACK_COORDS.lng], 14);

      setMapBaseLayer(activeMapKey);
      markersLayer = L.layerGroup().addTo(map);

      map.on('dragstart', () => setFollowMode(false));

      let pressTimer = null;
      let startPoint = null;
      const mapEl = document.getElementById('map');

      mapEl.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1 || e.target.closest('.leaflet-marker-icon, .leaflet-popup, .leaflet-control')) {
          clearTimeout(pressTimer);
          return;
        }
        const t = e.touches[0];
        startPoint = { x: t.clientX, y: t.clientY };

        pressTimer = setTimeout(() => {
          const ring = document.createElement('div');
          ring.className = 'longpress-ring';
          ring.style.left = `${t.clientX}px`;
          ring.style.top = `${t.clientY}px`;
          document.body.appendChild(ring);
          setTimeout(() => ring.remove(), 600);

          haptic(25);
          const containerPt = map.mouseEventToContainerPoint(t);
          const latlng = map.containerPointToLatLng(containerPt);
          openCreateSheet(latlng.lat, latlng.lng);
        }, 550);
      }, { passive: true });

      mapEl.addEventListener('touchmove', (e) => {
        if (!startPoint || !e.touches.length) return;
        const t = e.touches[0];
        if (Math.hypot(t.clientX - startPoint.x, t.clientY - startPoint.y) > 10) {
          clearTimeout(pressTimer);
        }
      }, { passive: true });

      mapEl.addEventListener('touchend', () => clearTimeout(pressTimer), { passive: true });
      mapEl.addEventListener('touchcancel', () => clearTimeout(pressTimer), { passive: true });

      map.on('contextmenu', (e) => {
        haptic(20);
        openCreateSheet(e.latlng.lat, e.latlng.lng);
      });
    }

    function createPinIcon(tipoParada, poiId = null) {
      const style = TIPO_STYLES[tipoParada] || TIPO_STYLES['Otro'];
      const fav = poiId != null && esFavorito(poiId);
      const vis = poiId != null && esVisitado(poiId);
      const extraClass = `${fav ? ' pin-favorite' : ''}${vis ? ' pin-visited' : ''}`;
      const badge = vis
        ? '<span class="pin-status-badge vis">✓</span>'
        : fav
          ? '<span class="pin-status-badge fav">★</span>'
          : '';
      return L.divIcon({
        className: '',
        html: `<div class="custom-pin${extraClass}" style="background:${style.color};position:relative;">${style.svg}${badge}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -34]
      });
    }

    function matchesSearchQuery(p, q) {
      if (!q) return true;
      return (
        String(p.lugar || '').toLowerCase().includes(q) ||
        String(p.km ?? '').includes(q) ||
        String(p.tipoParada || '').toLowerCase().includes(q)
      );
    }

    function refreshUI() {
      const searchQ = (document.getElementById('listSearchInput')?.value || '').trim().toLowerCase();
      const allFiltered = getFilteredList('');
      const searchFiltered = searchQ
        ? allFiltered.filter(p => matchesSearchQuery(p, searchQ))
        : allFiltered;

      document.getElementById('listCountBadge').textContent = allFiltered.length;
      document.getElementById('sortModeBtn').textContent = sortByDistance ? 'GPS' : 'KM';

      renderMarkers(allFiltered);
      renderListSheet(searchFiltered);
      updateNearestHud(allFiltered);
    }

    function updateNearestHud(list) {
      const hud = document.getElementById('nextPoiHud');
      if (!currentPos || !list.length) {
        hud.classList.remove('visible');
        return;
      }

      let nearest = list[0];
      for (const item of list) {
        if ((item._distKm ?? 99999) < (nearest._distKm ?? 99999)) {
          nearest = item;
        }
      }

      document.getElementById('hudDistPill').textContent = formatDistance(nearest._distKm);
      document.getElementById('hudTitle').textContent = nearest.lugar;
      document.getElementById('hudSub').textContent = `${nearest.tipoParada} • KM ${nearest.km ?? 0} • ${nearest.sentido}`;
      document.getElementById('hudWazeLink').href = `https://waze.com/ul?ll=${nearest.lat},${nearest.lng}&navigate=yes`;
      document.getElementById('hudMapsLink').href = `geo:${nearest.lat},${nearest.lng}?q=${nearest.lat},${nearest.lng}(${encodeURIComponent(nearest.lugar)})`;

      document.getElementById('hudInfoTap').onclick = () => {
        haptic(12);
        focusPoiOnMap(nearest);
      };

      hud.classList.add('visible');
    }

    function getPoiDataKey(p) {
      return JSON.stringify([
        Number(p.lat),
        Number(p.lng),
        String(p.lugar ?? ''),
        String(p.tipoParada ?? ''),
        String(p.km ?? 0),
        String(p.sentido ?? ''),
        esFavorito(p.id) ? 1 : 0,
        esVisitado(p.id) ? 1 : 0
      ]);
    }

    function updatePopupDistance(container, distKm) {
      if (!container) return;
      const distLabel = container.querySelector('.spec-dist-label');
      const distVal = container.querySelector('.spec-dist-val');
      if (!distLabel || !distVal) return;
      if (distKm != null && !Number.isNaN(distKm)) {
        distVal.textContent = formatDistance(distKm);
        distLabel.style.display = '';
        distVal.style.display = '';
      } else {
        distLabel.style.display = 'none';
        distVal.style.display = 'none';
      }
    }

    function buildPopupElement(p) {
      const gpsString = `${p.lat}, ${p.lng}`;
      const geoUrl = `geo:${p.lat},${p.lng}?q=${p.lat},${p.lng}(${encodeURIComponent(p.lugar)})`;
      const wazeUrl = `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes`;
      const hasDist = p._distKm != null && !Number.isNaN(p._distKm);

      const container = document.createElement('div');
      container.className = 'poi-card';
      container.innerHTML = `
        <div class="poi-card-title">${escapeHtml(p.lugar)}</div>
        <div class="poi-specs">
          <span class="spec-label">TIPO:</span>
          <span class="spec-val">${escapeHtml(p.tipoParada)}</span>
          <span class="spec-label">KM:</span>
          <span class="spec-val">${escapeHtml(String(p.km ?? 0))}</span>
          <span class="spec-label">SENTIDO:</span>
          <span class="spec-val">${escapeHtml(p.sentido)}</span>
          <span class="spec-label spec-dist-label" style="${hasDist ? '' : 'display:none;'}">DISTANCIA:</span>
          <span class="spec-val spec-dist-val" style="${hasDist ? '' : 'display:none;'}">${hasDist ? escapeHtml(formatDistance(p._distKm)) : ''}</span>
          <span class="spec-label">GPS:</span>
          <span class="spec-val spec-mono">${escapeHtml(gpsString)}</span>
        </div>
        <div class="poi-card-btns">
          <div class="poi-card-row">
            <a href="${geoUrl}" class="nav-link nav-gmaps">Google Maps</a>
            <a href="${wazeUrl}" target="_blank" rel="noopener" class="nav-link nav-waze">Waze</a>
          </div>
          <div class="poi-card-row">
            <button type="button" class="nav-link nav-fav${esFavorito(p.id) ? ' active' : ''}">${esFavorito(p.id) ? '★ Favorito' : '☆ Favorito'}</button>
            <button type="button" class="nav-link nav-vis${esVisitado(p.id) ? ' active' : ''}">${esVisitado(p.id) ? '✓ Visitado' : '○ Visitado'}</button>
          </div>
          <div class="poi-card-row">
            <button type="button" class="nav-link nav-edit">Editar</button>
            <button type="button" class="nav-link nav-share">Compartir</button>
          </div>
          <button type="button" class="nav-link nav-del">Eliminar</button>
        </div>
      `;

      container.querySelector('.nav-fav').addEventListener('click', () => {
        haptic(12);
        const nuevo = toggleFavorito(p.id);
        showToast(nuevo ? 'Marcado como favorito.' : 'Quitado de favoritos.');
        refreshUI();
      });

      container.querySelector('.nav-vis').addEventListener('click', () => {
        haptic(12);
        const nuevo = toggleVisitado(p.id);
        showToast(nuevo ? 'Parada marcada como visitada.' : 'Parada desmarcada.');
        refreshUI();
      });

      container.querySelector('.nav-edit').addEventListener('click', () => {
        haptic(12);
        map.closePopup();
        openEditSheet(p);
      });

      container.querySelector('.nav-share').addEventListener('click', async () => {
        haptic(12);
        const gmapsShare = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
        const shareText = `${p.lugar} (${p.tipoParada} - KM ${p.km} - ${p.sentido})\nGPS: ${gpsString}`;
        if (navigator.share) {
          try {
            await navigator.share({ title: p.lugar, text: shareText, url: gmapsShare });
          } catch {}
        } else {
          await navigator.clipboard.writeText(`${shareText}\n${gmapsShare}`);
          showToast('Ubicación copiada al portapapeles.');
        }
      });

      container.querySelector('.nav-del').addEventListener('click', () => {
        haptic(15);
        openDeleteSheet(p.id, p.lugar);
      });

      return container;
    }

    function focusPoiOnMap(poi) {
      if (!poi || !map) return;
      setFollowMode(false);
      const marker = markerEntriesById[poi.id]?.marker;
      if (!marker) return;
      map.setView([poi.lat, poi.lng], 16, { animate: false });
      marker.openPopup();
    }

    function renderMarkers(list) {
      if (!markersLayer) return;

      const visibleIds = new Set(list.map(p => p.id));

      // Eliminar solo marcadores que ya no corresponden al filtro actual
      for (const existingId of Object.keys(markerEntriesById)) {
        if (!visibleIds.has(existingId)) {
          const entry = markerEntriesById[existingId];
          if (activePopupPoiId === existingId) {
            activePopupPoiId = null;
          }
          markersLayer.removeLayer(entry.marker);
          delete markerEntriesById[existingId];
        }
      }

      const popupOptions = {
        maxWidth: 290,
        autoPan: true,
        autoPanPaddingTopLeft: L.point(16, 150),
        autoPanPaddingBottomRight: L.point(16, 110)
      };

      list.forEach(p => {
        const dataKey = getPoiDataKey(p);
        const existing = markerEntriesById[p.id];

        if (existing) {
          if (existing.dataKey === dataKey) {
            // Mantener el marcador y su popup abiertos sin recrear el DOM
            updatePopupDistance(existing.popupEl, p._distKm);
            return;
          }

          // Actualizar marcador existente en sitio (sin clearLayers)
          existing.marker.setLatLng([p.lat, p.lng]);
          existing.marker.setIcon(createPinIcon(p.tipoParada, p.id));
          const updatedContainer = buildPopupElement(p);
          if (existing.marker.getPopup()) {
            existing.marker.setPopupContent(updatedContainer);
          } else {
            existing.marker.bindPopup(updatedContainer, popupOptions);
          }
          existing.dataKey = dataKey;
          existing.tipoParada = p.tipoParada;
          existing.popupEl = updatedContainer;
          return;
        }

        const marker = L.marker([p.lat, p.lng], {
          icon: createPinIcon(p.tipoParada, p.id)
        });
        const container = buildPopupElement(p);

        marker.bindPopup(container, popupOptions);
        marker.on('click', () => {
          haptic(10);
          setFollowMode(false);
        });
        marker.on('popupopen', () => {
          activePopupPoiId = p.id;
          setFollowMode(false);
        });
        marker.on('popupclose', () => {
          if (activePopupPoiId === p.id) {
            activePopupPoiId = null;
          }
        });

        marker.addTo(markersLayer);
        markerEntriesById[p.id] = {
          marker,
          dataKey,
          tipoParada: p.tipoParada,
          popupEl: container
        };
      });
    }

    function renderListSheet(list) {
      const container = document.getElementById('poiListContainer');
      document.getElementById('listSheetCount').textContent = `(${list.length})`;
      container.innerHTML = '';

      if (list.length === 0) {
        container.innerHTML = `<p style="font-size:13px; color:var(--text-muted); text-align:center; padding:18px 6px;">
          Sin paradas para este filtro.
        </p>`;
        return;
      }

      list.forEach(p => {
        const wazeUrl = `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes`;
        const distBadge = p._distKm != null
          ? `<span class="poi-dist-tag">${formatDistance(p._distKm)}</span>`
          : '';

        const fav = esFavorito(p.id);
        const vis = esVisitado(p.id);
        const item = document.createElement('div');
        item.className = `poi-list-item${fav ? ' is-favorite' : ''}${vis ? ' is-visited' : ''}`;
        item.innerHTML = `
          <div class="poi-list-info">
            <div class="poi-list-top">
              <div class="poi-list-name">${fav ? '★ ' : ''}${vis ? '✓ ' : ''}${escapeHtml(p.lugar)}</div>
              ${distBadge}
            </div>
            <div class="poi-list-bottom-row">
              <div class="poi-item-actions">
                <button type="button" class="poi-icon-btn poi-btn-fav${fav ? ' active' : ''}" title="Favorito" aria-label="Favorito">${fav ? '★' : '☆'}</button>
                <button type="button" class="poi-icon-btn poi-btn-vis${vis ? ' active' : ''}" title="Visitado" aria-label="Visitado">${vis ? '✓' : '○'}</button>
                <a href="${wazeUrl}" target="_blank" rel="noopener" class="poi-icon-btn poi-btn-waze" title="Ir con Waze" aria-label="Navegar con Waze">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
                    <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
                  </svg>
                </a>
                <button type="button" class="poi-icon-btn poi-btn-del" title="Eliminar" aria-label="Eliminar">✕</button>
              </div>
            </div>
          </div>
        `;

        item.querySelector('.poi-list-info').addEventListener('click', () => {
          haptic(12);
          closeAllSheets();
          focusPoiOnMap(p);
        });

        item.querySelector('.poi-btn-fav').addEventListener('click', (e) => {
          e.stopPropagation();
          haptic(10);
          toggleFavorito(p.id);
          refreshUI();
        });

        item.querySelector('.poi-btn-vis').addEventListener('click', (e) => {
          e.stopPropagation();
          haptic(10);
          toggleVisitado(p.id);
          refreshUI();
        });

        item.querySelector('.poi-btn-waze').addEventListener('click', (e) => {
          e.stopPropagation();
        });

        item.querySelector('.poi-btn-del').addEventListener('click', (e) => {
          e.stopPropagation();
          haptic(15);
          openDeleteSheet(p.id, p.lugar);
        });

        container.appendChild(item);
      });
    }

    // =========================================================================
    // GEOLOCALIZACIÓN ANDROID DE ALTA PRECISIÓN
    // =========================================================================
    function initGeolocation() {
      if (!('geolocation' in navigator)) {
        updateGpsChip('err', 'Sin GPS');
        return;
      }

      let centeredOnce = false;

      navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy, heading, speed } = pos.coords;
          currentPos = { lat: latitude, lng: longitude };
          if (typeof heading === 'number' && !Number.isNaN(heading)) {
            currentHeading = heading;
          }
          if (typeof speed === 'number' && !Number.isNaN(speed)) {
            currentSpeedMs = speed;
          }
          detectarSentidoAutomatico(currentHeading, currentSpeedMs, latitude, longitude);

          updateGpsChip('ok', `GPS ±${Math.round(accuracy)}m`);

          if (!userMarker) {
            const icon = L.divIcon({
              className: '',
              html: '<div class="user-dot-wrap"><div class="user-dot-pulse"></div><div class="user-dot-core"></div></div>',
              iconSize: [24, 24],
              iconAnchor: [12, 12]
            });
            userMarker = L.marker([latitude, longitude], { icon, interactive: false, zIndexOffset: 1000 }).addTo(map);
            userCircle = L.circle([latitude, longitude], {
              radius: accuracy, color: '#15803d', fillOpacity: 0.08, weight: 1, interactive: false
            }).addTo(map);
          } else {
            userMarker.setLatLng([latitude, longitude]);
            userCircle.setLatLng([latitude, longitude]).setRadius(accuracy);
          }

          if (!centeredOnce || (followGpsMode && !activePopupPoiId)) {
            map.setView([latitude, longitude], centeredOnce ? map.getZoom() : 15);
            centeredOnce = true;
          }

          refreshUI();

          const sentidoActivo = document.getElementById('sentidoFilter')?.value;
          evaluarAlertasProximidad(
            latitude,
            longitude,
            getFilteredList(''),
            (poi, distCarreteraKm) => {
              haptic(35);
              showToast(`Próxima parada (${formatDistance(distCarreteraKm)}): ${poi.lugar}`);
            },
            {
              radioKm: 5.0,
              sentido: sentidoActivo && sentidoActivo !== 'TODOS' ? sentidoActivo : detectAutoSentido(),
              soloPorDelante: true
            }
          );
        },
        () => {
          updateGpsChip('err', 'GPS inactivo');
          if (!centeredOnce) {
            showToast('GPS no disponible. Mostrando ubicación base.');
            centeredOnce = true;
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 }
      );
    }

    // =========================================================================
    // BOTTOM SHEETS NATIVOS (Gestos táctiles + Botón Atrás Android)
    // =========================================================================
    function openSheet(id) {
      closeAllSheets(true);
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.add('open');
      activeSheetId = id;
      window.history.pushState({ sheet: id }, '');
    }

    function closeAllSheets(fromHistory = false) {
      document.querySelectorAll('[data-modal-backdrop].open').forEach(el => {
        el.classList.remove('open');
        const sheet = el.querySelector('[data-modal-panel]');
        if (sheet) sheet.style.transform = '';
      });
      if (activeSheetId && !fromHistory && window.history.state?.sheet) {
        pendingProgrammaticBack++;
        window.history.back();
      }
      activeSheetId = null;
    }

    window.addEventListener('popstate', () => {
      if (pendingProgrammaticBack > 0) {
        pendingProgrammaticBack--;
        return;
      }
      if (activeSheetId) {
        closeAllSheets(true);
      } else if (map) {
        map.closePopup();
      }
    });

    document.querySelectorAll('[data-modal-backdrop]').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeAllSheets();
      });

      const sheet = backdrop.querySelector('[data-modal-panel]');
      const dragZone = backdrop.querySelector('[data-modal-drag]');
      if (!sheet || !dragZone) return;

      let startY = 0;
      let currentDeltaY = 0;

      dragZone.addEventListener('touchstart', (e) => {
        startY = e.touches[0].clientY;
        currentDeltaY = 0;
        sheet.classList.add('dragging');
      }, { passive: true });

      dragZone.addEventListener('touchmove', (e) => {
        const delta = e.touches[0].clientY - startY;
        if (delta > 0) {
          currentDeltaY = delta;
          sheet.style.transform = `translateY(${delta}px)`;
        }
      }, { passive: true });

      dragZone.addEventListener('touchend', () => {
        sheet.classList.remove('dragging');
        if (currentDeltaY > 75) {
          haptic(10);
          closeAllSheets();
        } else {
          sheet.style.transform = '';
        }
      });
    });

    function detectAutoSentido() {
      const fSentido = document.getElementById('sentidoFilter').value;
      if (fSentido === 'Norte-Sur' || fSentido === 'Sur-Norte') return fSentido;
      const geoSentido = detectarSentidoAutomatico(
        currentHeading,
        currentSpeedMs,
        currentPos ? currentPos.lat : null,
        currentPos ? currentPos.lng : null
      );
      if (geoSentido) return geoSentido;
      return roomCode === 'hacia-la-serena' ? 'Sur-Norte' : 'Norte-Sur';
    }

    function openCreateSheet(lat, lng) {
      document.getElementById('poiForm').reset();
      document.getElementById('poiEditId').value = '';
      document.getElementById('createSheetTitle').textContent = 'Nueva Parada en Ruta';
      document.getElementById('savePoiSubmitBtn').textContent = 'Guardar Parada';
      document.getElementById('poiKm').value = '0';
      document.getElementById('poiSentido').value = detectAutoSentido();
      document.getElementById('poiGpsInput').value = `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
      openSheet('createSheet');
    }

    function openEditSheet(parada) {
      document.getElementById('poiEditId').value = parada.id;
      document.getElementById('createSheetTitle').textContent = 'Editar Parada';
      document.getElementById('savePoiSubmitBtn').textContent = 'Actualizar Parada';
      document.getElementById('poiLugar').value = parada.lugar || '';
      document.getElementById('poiTipo').value = parada.tipoParada || 'Otro';
      document.getElementById('poiKm').value = parada.km ?? 0;
      document.getElementById('poiSentido').value = parada.sentido === 'Sur-Norte' ? 'Sur-Norte' : 'Norte-Sur';
      document.getElementById('poiGpsInput').value = `${parada.lat}, ${parada.lng}`;
      openSheet('createSheet');
    }

    function openDeleteSheet(id, lugar) {
      deleteTargetId = id;
      document.getElementById('deleteMsg').textContent =
        `¿Eliminar la parada "${lugar}" de "${getRoomDisplayName(roomCode)}"? Se borrará en todos los dispositivos conectados.`;
      openSheet('deleteSheet');
    }

    function openSettingsModal() {
      haptic(12);
      mapLayerSelect.value = activeMapKey;
      document.getElementById('userAliasInput').value = ALIAS_LIST.includes(userAlias) ? userAlias : 'Lizardo';

      if (PRESET_ROOMS[roomCode]) {
        roomSelect.value = roomCode;
        customRoomField.style.display = 'none';
      } else {
        roomSelect.value = '__custom__';
        customRoomField.style.display = 'block';
        customRoomInput.value = roomCode;
      }

      openSheet('settingsSheet');
    }

    // =========================================================================
    // EVENTOS DE INTERFAZ
    // =========================================================================
    document.getElementById('tipoFilter').addEventListener('change', () => { haptic(10); refreshUI(); });
    document.getElementById('sentidoFilter').addEventListener('change', () => { haptic(10); refreshUI(); });
    document.getElementById('wakeLockBtn').addEventListener('click', toggleWakeLock);
    document.getElementById('roomChipBtn').addEventListener('click', openSettingsModal);

    document.getElementById('listBtn').addEventListener('click', () => {
      haptic(12);
      document.getElementById('listSearchInput').value = '';
      renderListSheet(getFilteredList(''));
      openSheet('listSheet');
    });

    document.getElementById('listSearchInput').addEventListener('input', (e) => {
      renderListSheet(getFilteredList(e.target.value));
    });

    document.getElementById('sortModeBtn').addEventListener('click', () => {
      haptic(12);
      if (!sortByDistance && !currentPos) {
        showToast('Esperando señal GPS para ordenar por distancia.');
        return;
      }
      sortByDistance = !sortByDistance;
      savePrefs();
      refreshUI();
    });

    document.getElementById('closeListBtn').addEventListener('click', () => closeAllSheets());

    document.getElementById('centerGpsBtn').addEventListener('click', () => {
      haptic(15);
      if (currentPos) {
        setFollowMode(true);
        map.setView([currentPos.lat, currentPos.lng], 16);
        showToast('Seguimiento GPS activado.');
      } else {
        showToast('Obteniendo ubicación GPS...');
      }
    });

    document.getElementById('addGpsBtn').addEventListener('click', () => {
      haptic(18);
      if (currentPos) {
        openCreateSheet(currentPos.lat, currentPos.lng);
      } else {
        const c = map.getCenter();
        showToast('Sin GPS: usando centro del mapa.');
        openCreateSheet(c.lat, c.lng);
      }
    });

    document.getElementById('useMyGpsFieldBtn').addEventListener('click', () => {
      haptic(12);
      if (currentPos) {
        document.getElementById('poiGpsInput').value = `${currentPos.lat.toFixed(6)}, ${currentPos.lng.toFixed(6)}`;
        showToast('Coordenadas GPS actualizadas.');
      } else {
        showToast('Señal GPS no disponible aún.');
      }
    });

    document.getElementById('cancelCreateBtn').addEventListener('click', () => closeAllSheets());

    document.getElementById('poiForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      haptic(20);

      const editId = document.getElementById('poiEditId').value;
      const lugar = document.getElementById('poiLugar').value.trim();
      const tipoParada = document.getElementById('poiTipo').value;
      const kmRaw = document.getElementById('poiKm').value;
      const sentido = document.getElementById('poiSentido').value;
      const coords = parseGpsString(document.getElementById('poiGpsInput').value);

      if (!lugar) return showToast('El campo LUGAR es obligatorio.');
      if (!coords) return showToast('Formato GPS inválido. Use: latitud, longitud');

      const existing = editId ? poisMap[editId] : null;
      const paradaObj = {
        id: editId || generateId(),
        lugar,
        tipoParada,
        km: kmRaw === '' ? 0 : Number(kmRaw),
        lat: coords.lat,
        lng: coords.lng,
        gps: `${coords.lat}, ${coords.lng}`,
        sentido,
        author: existing?.author || userAlias,
        createdAt: existing?.createdAt || new Date().toISOString()
      };

      closeAllSheets();
      await persistParada(paradaObj);
      setFollowMode(false);
      map.setView([coords.lat, coords.lng], 16);
      showToast(editId ? 'Parada actualizada.' : 'Parada guardada.');
    });

    // =========================================================================
    // CONFIGURACIÓN UNIFICADA (Engranaje)
    // =========================================================================
    const roomSelect = document.getElementById('roomSelect');
    const customRoomField = document.getElementById('customRoomField');
    const customRoomInput = document.getElementById('customRoomInput');
    const mapLayerSelect = document.getElementById('mapLayerSelect');

    roomSelect.addEventListener('change', () => {
      customRoomField.style.display = roomSelect.value === '__custom__' ? 'block' : 'none';
    });

    mapLayerSelect.addEventListener('change', () => {
      haptic(10);
      setMapBaseLayer(mapLayerSelect.value);
      showToast(`Mapa: ${MAP_LAYERS_CONFIG[mapLayerSelect.value].name}`);
    });

    document.getElementById('settingsBtn').addEventListener('click', openSettingsModal);
    document.getElementById('closeSettingsBtn').addEventListener('click', () => closeAllSheets());

    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
      haptic(15);
      const aliasVal = document.getElementById('userAliasInput').value.trim();
      if (aliasVal) userAlias = aliasVal;

      const selectedRoom = roomSelect.value === '__custom__'
        ? customRoomInput.value.trim()
        : roomSelect.value;

      closeAllSheets();
      connectToRoom(selectedRoom || 'hacia-puerto-montt');
      showToast(`Conectado a: ${getRoomDisplayName(roomCode)}`);
    });

    document.getElementById('shareInviteBtn').addEventListener('click', async () => {
      haptic(12);
      const shareUrl = `${window.location.origin}${window.location.pathname}?grupo=${encodeURIComponent(roomCode)}`;
      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Ruta5-NS',
            text: `Únete a la ruta "${getRoomDisplayName(roomCode)}":`,
            url: shareUrl
          });
        } catch {}
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Enlace copiado al portapapeles.');
      }
    });

    // Exportar / Importar
    function downloadFile(content, filename, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const list = Object.values(poisMap);
      if (!list.length) return showToast('No hay paradas para exportar.');
      downloadFile(JSON.stringify(list, null, 2), `paradas_${roomCode}.json`, 'application/json');
      closeAllSheets();
    });

    document.getElementById('exportKmlBtn').addEventListener('click', () => {
      const list = Object.values(poisMap);
      if (!list.length) return showToast('No hay paradas para exportar.');
      const placemarks = list.map(p => `
    <Placemark>
      <name>${escapeHtml(p.lugar)}</name>
      <description><![CDATA[TIPO PARADA: ${safeCdata(p.tipoParada)}
KM: ${safeCdata(p.km)}
GPS: ${p.lat}, ${p.lng}
SENTIDO: ${safeCdata(p.sentido)}]]></description>
      <ExtendedData>
        <Data name="TIPO PARADA"><value>${escapeHtml(p.tipoParada)}</value></Data>
        <Data name="KM"><value>${escapeHtml(String(p.km))}</value></Data>
        <Data name="SENTIDO"><value>${escapeHtml(p.sentido)}</value></Data>
      </ExtendedData>
      <Point><coordinates>${p.lng},${p.lat},0</coordinates></Point>
    </Placemark>`).join('');

      const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escapeHtml(getRoomDisplayName(roomCode))}</name>${placemarks}</Document></kml>`;
      downloadFile(kml, `paradas_${roomCode}.kml`, 'application/vnd.google-earth.kml+xml');
      closeAllSheets();
    });

    document.getElementById('importJsonBtn').addEventListener('click', () => {
      document.getElementById('importFileInput').click();
    });

    document.getElementById('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          let arr = [];

          if (Array.isArray(parsed)) {
            arr = parsed;
          } else if (parsed && typeof parsed === 'object') {
            Object.entries(parsed).forEach(([groupKey, items]) => {
              if (Array.isArray(items)) {
                items.forEach(it => arr.push({ ...it, _groupSentido: groupKey }));
              }
            });
          } else {
            throw new Error();
          }

          const updates = {};
          let count = 0;

          arr.forEach(item => {
            const lugar = item.lugar || item.LUGAR || item.nombre || item.name;
            const latVal = item.lat ?? item.latitud;
            const lngVal = item.lng ?? item.longitud;
            const parsedCoords = (typeof latVal === 'number' && typeof lngVal === 'number')
              ? { lat: latVal, lng: lngVal }
              : parseGpsString(item.gps || item.GPS);

            if (lugar && parsedCoords) {
              const id = item.id || generateId();
              const rawSentido = String(item.sentido || item.SENTIDO || item._groupSentido || 'Norte-Sur').trim();
              const sentidoValid = rawSentido.includes('Sur-Norte') ? 'Sur-Norte' : 'Norte-Sur';

              const obj = {
                id,
                lugar: String(lugar).trim(),
                tipoParada: item.tipoParada || item['TIPO PARADA'] || item.tipo || 'Otro',
                km: Number(item.km ?? item.KM ?? 0) || 0,
                lat: parsedCoords.lat,
                lng: parsedCoords.lng,
                gps: `${parsedCoords.lat}, ${parsedCoords.lng}`,
                sentido: sentidoValid,
                author: item.author || userAlias,
                createdAt: item.createdAt || new Date().toISOString()
              };
              poisMap[id] = obj;
              updates[`rooms/${roomCode}/paradas/${id}`] = obj;
              count++;
            }
          });

          saveLocalCache();
          refreshUI();
          if (count > 0) {
            await update(ref(db), updates);
          }
          closeAllSheets();
          haptic(25);
          showToast(`${count} paradas importadas.`);
        } catch {
          showToast('Archivo JSON inválido.');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    // Eliminación
    document.getElementById('cancelDeleteBtn').addEventListener('click', () => closeAllSheets());
    document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
      haptic(25);
      if (deleteTargetId) {
        if (activePopupPoiId === deleteTargetId) activePopupPoiId = null;
        await deleteParadaById(deleteTargetId);
        map.closePopup();
        showToast('Parada eliminada.');
      }
      closeAllSheets();
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
    }

    // v16: Pantalla de inicio (Splash) y configuración inicial de primer uso
    function runStartupScreens() {
      const splash = document.getElementById('splashScreen');
      const onboarding = document.getElementById('onboardingScreen');
      const confirmBtn = document.getElementById('onboardingConfirmBtn');
      const optionBtns = Array.from(document.querySelectorAll('#onboardingAliasGrid .alias-option'));
      const onboardingDone = localStorage.getItem(ONBOARDING_KEY) === '1';

      setTimeout(() => {
        if (splash) splash.classList.add('hidden');
        if (!onboardingDone && onboarding) {
          onboarding.classList.add('open');
        }
      }, 1500);

      let selectedOnboardingAlias = '';
      optionBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          haptic(10);
          optionBtns.forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          selectedOnboardingAlias = btn.dataset.alias;
          confirmBtn.disabled = !ALIAS_LIST.includes(selectedOnboardingAlias);
        });
      });

      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          if (!ALIAS_LIST.includes(selectedOnboardingAlias)) return;
          haptic(18);
          userAlias = selectedOnboardingAlias;
          localStorage.setItem(ONBOARDING_KEY, '1');
          savePrefs();
          onboarding.classList.remove('open');
          showToast(`Bienvenido, ${userAlias}`);
        });
      }
    }


    // =========================================================================
    // INTEGRACIÓN v16.8: Favoritos/Visitados, Descarga Offline, Auto-Sync y Pantalla Completa
    // =========================================================================
    function updateOfflineSyncStatus() {
      const el = document.getElementById('offlineSyncStatus');
      if (!el) return;
      const pending = obtenerColaPendiente().length;
      el.textContent = pending > 0
        ? `${pending} cambio(s) pendiente(s) de sincronizar`
        : 'Sin cambios pendientes';
    }

    document.getElementById('downloadTripBtn')?.addEventListener('click', () => {
      haptic(15);
      const pois = Object.values(poisMap);
      const res = descargarDatosViaje(roomCode, pois);
      showToast(
        res.ok
          ? `Viaje guardado offline: ${res.total} paradas de "${getRoomDisplayName(roomCode)}".`
          : 'No se pudo guardar el viaje localmente.'
      );
    });

    document.getElementById('fullscreenBtn')?.addEventListener('click', async () => {
      haptic(12);
      const active = await alternarPantallaCompleta(map);
      document.getElementById('fullscreenBtn')?.classList.toggle('active', active);
      showToast(active ? 'Modo pantalla completa activado.' : 'Modo pantalla completa desactivado.');
    });

    document.getElementById('filterFavBtn')?.addEventListener('click', (e) => {
      haptic(10);
      soloFavoritos = !soloFavoritos;
      e.currentTarget.classList.toggle('active', soloFavoritos);
      e.currentTarget.setAttribute('aria-pressed', String(soloFavoritos));
      refreshUI();
    });

    document.getElementById('filterHideVisBtn')?.addEventListener('click', (e) => {
      haptic(10);
      ocultarVisitados = !ocultarVisitados;
      e.currentTarget.classList.toggle('active', ocultarVisitados);
      e.currentTarget.setAttribute('aria-pressed', String(ocultarVisitados));
      refreshUI();
    });

    iniciarAutoSync(async (item) => {
      if (item.tipo === 'upsert' && item.poi) {
        await set(ref(db, `rooms/${item.roomId}/paradas/${item.poi.id}`), item.poi);
      } else if (item.tipo === 'delete' && item.poiId) {
        await remove(ref(db, `rooms/${item.roomId}/paradas/${item.poiId}`));
      }
    }, (resultado) => {
      updateOfflineSyncStatus();
      if (resultado.sincronizados > 0) {
        showToast(`Sincronizados ${resultado.sincronizados} cambio(s) pendiente(s).`);
      }
    });

    updateOfflineSyncStatus();

    initMap();
    initGeolocation();
    connectToRoom(roomCode);
    runStartupScreens();
