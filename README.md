# Ruta5-NS v16.7 — Paquete consolidado de mejoras (Capacitor / Leaflet)

Construido a partir del contenido de `Ruta5-NS-v16.6-capacitor-mejoras.zip` manteniendo la arquitectura **Capacitor + Leaflet + Firebase RTDB** (sin código nativo Kotlin).

## Contenido incluido (15 archivos)

- **Geometría y navegación:** `www/js/ruta5-geometry.js`, `www/js/sentido-auto.js`, `www/js/proximity-alerts.js`, `www/js/navigation.js`.
- **Estado local y sincronización offline:** `www/js/poi-state.js` y el nuevo conector de interfaz **`www/js/poi-state-ui.js`** (marcadores diferenciados en Leaflet, botones Favorito/Visitado en popup, descarga de viaje por sala y cola offline con auto-sync).
- **Estilos visuales:** **`www/css/poi-state.css`** (estilos para favoritos, visitados, acciones de popup, vista de lista y modo pantalla completa).
- **Lista, cercanos y pantalla completa:** `www/js/nearby-and-list.js`, `www/js/fullscreen-mode.js`.
- **Infraestructura:** `www/js/firebase.js`, `www/sw.js` (`ruta5-ns-app-v16.7`), `scripts/configure-android.py`, `database.rules.json`, `.github/workflows/build-apk.yml`.

## Integración rápida en la app existente

1. En `www/index.html`:
   - Agregue `<link rel="stylesheet" href="./css/poi-state.css">`.
   - Verifique que `app.js` cargue con `type="module"`.
   - En el menú de ajustes, agregue `<button type="button" id="downloadTripBtn">Descargar datos de viaje (offline)</button>` y `<small id="offlineSyncStatus" class="offline-sync-status">Sin cambios pendientes</small>`.
2. En `www/js/app.js`, importe los helpers de `./poi-state-ui.js`:
   - `crearMarcadorPoi(L, poi, () => renderPois())` para crear marcadores con estilos de favorito/visitado y botones en el popup.
   - `conectarDescargaViaje(btn, () => currentRoomId, () => currentPois)` para guardar y recuperar datos de viaje sin conexión.
   - `conectarAutoSync(statusEl, syncHandler)` para encolar cambios offline y sincronizarlos automáticamente al recuperar Internet.
