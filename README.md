# Ruta5-NS v16.5+ — Paquete de mejoras y versionado incremental (Capacitor / Leaflet)

Paquete consolidado para la base **Ruta5-NS v16 (Capacitor + Leaflet + Firebase RTDB)** con versionado automático incremental a partir de **v16.5** (`16.5` -> `16.6` -> `16.7`...).

## Cómo funciona el versionado incremental

- El workflow `.github/workflows/build-apk.yml` busca el último tag `v<MAJOR>.*` en el repositorio:
  - Si aún no existe ningún tag `v16.*` (o es menor a `16.5`), la compilación inicia en **v16.5** (`versionCode: 1605`).
  - En cada compilación posterior, incrementa automáticamente el número menor en `+1` (`16.6`, `16.7`, etc.) y `versionCode` en `+1` (`1606`, `1607`, etc.).
- El workflow publica un **GitHub Release** con el tag `v<VERSION>` y adjunta `Ruta5-NS-v<VERSION>.apk`, para que la siguiente compilación detecte automáticamente la versión anterior.
- `scripts/configure-android.py` sincroniza `versionName` y `versionCode` en `android/app/build.gradle(.kts)` usando las variables de entorno `APP_VERSION_NAME` y `APP_VERSION_CODE` (o `package.json` como respaldo).

## Contenido del paquete

- `www/js/sentido-auto.js`: Detección automática de sentido de circulación (`Norte-Sur` / `Sur-Norte`) por rumbo GPS y filtrado de POIs.
- `www/js/navigation.js`: Accesos directos a Google Maps y Waze.
- `www/js/proximity-alerts.js`: Cálculo de distancia Haversine y alerta de proximidad a 5 km con vibración y deduplicación.
- `www/js/firebase.js`: Configuración externalizada mediante marcadores de posición (`__FIREBASE_*__`).
- `www/sw.js`: Service Worker con caché offline de tiles (Leaflet/OSM) y límite de tamaño (`MAX_TILES`).
- `scripts/configure-android.py`: Sincronización de `versionName`/`versionCode` incremental (`major.minor`), permisos y `<queries>` para Maps/Waze.
- `database.rules.json`: Reglas de validación de estructura y tipos en Firebase Realtime Database (`mapas-90c5f`).
- `.github/workflows/build-apk.yml`: Workflow de compilación Android con incremento automático desde `v16.5` y publicación en Releases.
