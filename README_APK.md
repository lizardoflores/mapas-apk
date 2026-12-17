# Paradas en Ruta v8 — Proyecto Capacitor para generar APK

## Cambios incluidos en esta revisión
- **GitHub Actions actualizado a acciones con Node.js 24 (`@v5`):** `actions/checkout@v5`, `actions/setup-node@v5`, `actions/setup-java@v5` y `actions/upload-artifact@v5`.
- **Ícono adaptativo completo de la aplicación:** Pin blanco con carretera en perspectiva y línea central ámbar sobre degradado azul (`#2563EB` → `#1E3A8A`), incluyendo:
  - `assets/icon-1024.png` (maestro en alta resolución).
  - `www/icons/` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).
  - `android-icons/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/` (25 PNGs: `ic_launcher`, `ic_launcher_round`, `ic_launcher_foreground`, `ic_launcher_background`, `ic_launcher_monochrome`).
  - `scripts/configure-android.py` ahora sobrescribe `res/values/ic_launcher_background.xml` (`#1D4ED8`), escribe `res/mipmap-anydpi-v26/ic_launcher.xml` y `ic_launcher_round.xml` (con `<monochrome>` para Android 13+) y asegura `android:icon` y `android:roundIcon` en `AndroidManifest.xml`.
  - El paso `python3 scripts/configure-android.py` ahora se ejecuta después de `npx cap sync android` para garantizar que los recursos finales queden aplicados antes de compilar.

## Compilación en GitHub Actions
1. Reemplaza los archivos del repositorio con el contenido de este ZIP (incluyendo `.github/workflows/build-apk.yml`, `android-icons/` y `scripts/configure-android.py`).
2. Haz commit y push a `main` (o ejecuta manualmente **Run workflow** en la pestaña **Actions**).
3. Descarga el artefacto `paradas-en-ruta-debug-apk` y extrae `app-debug.apk`.
