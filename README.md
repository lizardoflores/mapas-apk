# Ruta5-NS v16.11 — Proyecto Capacitor Android (Limpio y Optimizado)

Aplicación móvil colaborativa en **Capacitor + HTML5/CSS3/JS + Leaflet 1.9.4 + Firebase Realtime Database (`mapas-90c5f`)** para gestionar y navegar paradas en la Ruta 5 Chile.

## Optimizaciones aplicadas en v16.9

- **Limpieza de módulos huérfanos:** Se eliminaron 8 archivos JS sin uso (`gps.js`, `pois.js`, `storage.js`, `utils.js`, `navigation.js`, `nearby-and-list.js`, `poi-state-ui.js`, `firebase.js`) y `www/css/poi-state.css`.
- **CSS consolidado:** Estilos de favoritos, visitados, filtros rápidos, sincronización offline y pantalla completa unificados en `www/css/styles.css`.
- **Service Worker liviano (`www/sw.js`):** Caché `ruta5-ns-app-v16.9` limitado únicamente a los archivos activos más caché de tiles (`MAX_TILES = 800`).
- **Rendimiento en `www/js/app.js`:**
  - Eliminada función sin uso `calcDistanceKm()`.
  - `renderMarkers()` actualiza el ícono (`setIcon()`) solo cuando cambia `tipoParada`, favorito o visitado (`visualKey`).
  - `initGeolocation()` reutiliza la lista filtrada devuelta por `refreshUI()` para evaluar alertas de proximidad sin recalcular `getFilteredList()`.
- **CI/CD depurado (`.github/workflows/build-apk.yml`):** Eliminadas referencias a `www/js/firebase.js`, manteniendo caché de Gradle, inyección de `FIREBASE_API_KEY` y versionado automático incremental.

## Estructura del repositorio

- `www/index.html`, `www/manifest.json`, `www/sw.js`
- `www/css/styles.css`
- `www/js/app.js`, `www/js/ruta5-geometry.js`, `www/js/sentido-auto.js`, `www/js/proximity-alerts.js`, `www/js/poi-state.js`, `www/js/fullscreen-mode.js`
- `www/icons/`, `android-icons/`
- `package.json`, `capacitor.config.json`, `database.rules.json`, `scripts/configure-android.py`, `.github/workflows/build-apk.yml`
