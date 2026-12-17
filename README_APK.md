# Paradas en Ruta v8 — Proyecto Capacitor para generar APK

## Contenido del paquete
- `www/`: Aplicación web v8 (`index.html`, `manifest.json` actualizado a PNG, `sw.js` e íconos PNG en `www/icons/`).
- `android-icons/`: Íconos PNG por densidad (`mipmap-mdpi` a `mipmap-xxxhdpi`, incluyendo `ic_launcher.png`, `ic_launcher_round.png`, `ic_launcher_foreground.png` e `ic_launcher_background.png`).
- `capacitor.config.json`: Configuración base (`appId: cl.paradas.ruta`, `appName: Paradas en Ruta`, `webDir: www`, `androidScheme: https`).
- `scripts/configure-android.py`: Añade permisos (`INTERNET`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `VIBRATE`), `<uses-feature>` GPS opcional, `<queries>` para Google Maps / Waze / `geo:` y copia los íconos.
- `.github/workflows/build-apk.yml`: Compilación automática del archivo `app-debug.apk` en GitHub Actions.

## Opción 1: Compilar en GitHub Actions (sin Android Studio)
1. Crea un repositorio en GitHub (público o privado).
2. Sube el contenido de este ZIP a la raíz del repositorio (asegúrate de incluir la carpeta oculta `.github/workflows/build-apk.yml`).
3. En la pestaña **Actions** del repositorio, verifica la ejecución de **Build Android APK** (o ejecútala manualmente con **Run workflow**).
4. Al finalizar, descarga el artefacto `paradas-en-ruta-debug-apk` y extrae `app-debug.apk` para instalarlo en Android.

## Opción 2: Compilar localmente (Windows PowerShell + Node.js + Android Studio)
```powershell
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
python scripts/configure-android.py
npx cap sync android
npx cap open android
```
En Android Studio: **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

## Notas para pruebas en Android
- **Enlaces externos (`geo:` y `waze.com`):** Si algún enlace no abre la aplicación externa desde el WebView de Capacitor, se puede añadir intercepción en `MainActivity.java` (`shouldOverrideUrlLoading`) o usar un plugin de apertura externa.
- **Descarga de `.JSON` / `.KML`:** `<a download>` con `Blob` suele no disparar descargas en WebView nativo; en ese caso reemplazar `downloadFile` por `@capacitor/filesystem` + `@capacitor/share`.
- **Pantalla activa (`wakeLock`):** Si `navigator.wakeLock` no permanece activo en WebView, sustituir por un plugin nativo keep-awake.
- **Ajuste de versiones en CI:** El flujo `.github/workflows/build-apk.yml` usa Node.js 22 y Java 21 con la última versión compatible de Capacitor instalada dinámicamente; si una versión futura exige otro JDK o versión de Gradle, ajústalo en ese archivo.
