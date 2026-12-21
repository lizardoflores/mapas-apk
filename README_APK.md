# Paradas en Ruta v8 — Proyecto Capacitor APK (sin Android Auto)

## Cambios incluidos en esta revisión (v3)
- **Android Auto desactivado / revertido:** proyecto basado en la versión APK estándar sin `android-auto/`, sin `ParadasCarAppService`, sin permiso `androidx.car.app.MAP_TEMPLATES`, sin dependencia `androidx.car.app:app` y sin llamadas a `ParadasSync` en `www/index.html`.
- **Corrección de ficha (popup) de POI en el mapa:**
  - `renderMarkers()` ahora reconcilia marcadores por `id` en lugar de ejecutar `markersLayer.clearLayers()` en cada actualización de GPS (`watchPosition`) o de Firebase (`onValue`). Si el POI no cambió, el marcador y su popup permanecen abiertos y solo se actualiza el texto de distancia en vivo; si se editó, se actualiza en sitio (`setLatLng`, `setIcon`, `setPopupContent`).
  - Se evita la condición de carrera de `closeAllSheets()` + `window.history.back()` usando el contador `pendingProgrammaticBack` para impedir que el evento `popstate` cierre el popup recién abierto desde la lista de paradas.
  - Al abrir o pulsar un marcador se desactiva `followGpsMode` y se impide que `watchPosition` reposicione el mapa mientras `activePopupPoiId` esté activo.
  - `focusPoiOnMap()` usa `map.setView(..., { animate: false })` antes de `marker.openPopup()` y `popupOptions` define `autoPanPaddingTopLeft` / `autoPanPaddingBottomRight` para no ocultar la ficha bajo los controles flotantes.
  - El detector de pulsación larga (`touchstart` 550 ms) ignora toques iniciados sobre `.leaflet-marker-icon`, `.leaflet-popup` o `.leaflet-control`.
- **Caché PWA/WebView actualizada:** `CACHE_NAME` incrementado a `paradas-ruta-android-v8-apk-r3` en `www/sw.js`.

## Actualización del repositorio en GitHub
1. Elimina la carpeta `android-auto/` del repositorio si fue subida en la prueba anterior.
2. Reemplaza los archivos del repositorio con el contenido de este ZIP (`www/`, `scripts/configure-android.py`, `.github/workflows/build-apk.yml`, `android-icons/`, `capacitor.config.json`, `package.json`).
3. Haz commit y push a `main` (o ejecuta **Run workflow** en la pestaña **Actions**).
4. Descarga el artefacto `paradas-en-ruta-debug-apk` y extrae `app-debug.apk`.
