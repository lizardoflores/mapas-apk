# Ruta5-NS v17.0 — Paquete de mejoras (Capacitor / Leaflet)

Paquete consolidado con los módulos y configuraciones aplicables a la base **Ruta5-NS v16 (Capacitor + Leaflet + Firebase RTDB)**. No modifica la arquitectura hacia Android nativo ni Kotlin/Jetpack Compose.

## Contenido del paquete

- `www/js/sentido-auto.js`: Detección automática de sentido de circulación (`Norte-Sur` / `Sur-Norte`) por rumbo GPS y filtrado de POIs.
- `www/js/navigation.js`: Accesos directos a Google Maps y Waze.
- `www/js/proximity-alerts.js`: Cálculo de distancia Haversine y alerta de proximidad a 5 km con vibración y deduplicación.
- `www/js/firebase.js`: Configuración externalizada mediante marcadores de posición (`__FIREBASE_*__`).
- `www/sw.js`: Service Worker con caché offline de tiles (Leaflet/OSM) y límite de tamaño (`MAX_TILES`).
- `scripts/configure-android.py`: Sincronización de `versionName`/`versionCode` incremental (`major.minor`), permisos y `<queries>` para Maps/Waze.
- `database.rules.json`: Reglas de validación de estructura y tipos en Firebase Realtime Database (`mapas-90c5f`).
- `.github/workflows/build-apk.yml`: Workflow de referencia para verificación de compilación Android incremental (ej. `v17.0` -> `v17.1`).

## Uso sugerido

1. Copiar los archivos deseados sobre la raíz del proyecto `Ruta5-NS-v16`.
2. Configurar en GitHub (`Settings -> Secrets and variables -> Actions`) los secrets:
   - `FIREBASE_API_KEY`
   - `FIREBASE_AUTH_DOMAIN`
   - `FIREBASE_DATABASE_URL`
   - `FIREBASE_PROJECT_ID` (`mapas-90c5f`)
   - `FIREBASE_STORAGE_BUCKET`
   - `FIREBASE_MESSAGING_SENDER_ID`
   - `FIREBASE_APP_ID`
3. Cargar `database.rules.json` en la pestaña **Rules** de Firebase Realtime Database (`mapas-90c5f`).
4. El workflow `.github/workflows/build-apk.yml` puede ejecutarse manualmente (`workflow_dispatch`) para verificar la compilación APK sin alterar la aplicación base.
