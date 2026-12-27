# Ruta5-NS v16 — Proyecto Capacitor Android

## Cambios aplicados en v16
- **Renombrado del proyecto:** `Paradas en Ruta` → `Ruta5-NS` (`appId`: `com.lizardo.ruta5ns`, `package.json`: `ruta5-ns`).
- **Versión base actualizada:** `16.0.0` (`versionCode: 16`, `versionName: "16.0.0"`, `CACHE_NAME: 'ruta5-ns-android-v16'`).
- **Desacoplamiento de `www/index.html`:**
  - Estilos CSS extraídos a `www/css/styles.css`.
  - Lógica JavaScript principal extraída a `www/js/app.js`.
- **Service Worker actualizado (`www/sw.js`):** Caché precargada para `css/styles.css`, `js/app.js` y todos los módulos en `www/js/`.
- **Compilación y publicación automática (`.github/workflows/build-apk.yml`):**
  - Verificación de seguridad para impedir API keys literales en el repositorio.
  - Inyección de `secrets.FIREBASE_API_KEY` en `android/app/src/main/assets/public/js/app.js`.
  - Sincronización de versión, permisos e íconos con `scripts/configure-android.py`.
  - Compilación automática de `Ruta5-NS-v16.apk`, carga como artefacto y publicación en GitHub Releases (`v16-build-<run_number>`).

## Despliegue en GitHub
1. Descomprima el contenido de `Ruta5-NS-v16.zip` en la raíz del repositorio (incluyendo `.github/`).
2. En **Settings → Secrets and variables → Actions → New repository secret**, cree el secret `FIREBASE_API_KEY` con su clave de Firebase.
3. Ejecute `git push` a la rama `main` (o ejecute el workflow manualmente desde la pestaña **Actions → Build Android APK (Ruta5-NS v16)**).
4. Descargue `Ruta5-NS-v16.apk` desde **Releases** o desde el artefacto `Ruta5-NS-v16-debug-apk`.
