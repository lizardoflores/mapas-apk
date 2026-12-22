# Paradas en Ruta v14 — Proyecto Capacitor Android (sin Android Auto)

## Cambios aplicados en v14
- **Sin Android Auto:** se excluye `android-auto/`, `ParadasCarAppService`, `ParadasSync`, `androidx.car.app:app` y permisos de plantillas automotrices.
- **Gestión segura de Firebase:** la clave `apiKey` fue eliminada de `www/index.html` y reemplazada por `__FIREBASE_API_KEY__`. El workflow de GitHub Actions inyecta `secrets.FIREBASE_API_KEY` únicamente en `android/app/src/main/assets/public/index.html` durante la compilación y valida que no queden claves literales en el repositorio.
- **Eliminación de código y archivos redundantes:**
  - Eliminada la llamada redundante a `savePrefs()` en el arranque de `www/index.html` (ya ejecutada por `setMapBaseLayer()` y `connectToRoom()`).
  - Unificado el almacenamiento de marcadores eliminando el diccionario duplicado `leafletMarkersById` (se usa `markerEntriesById` como fuente única).
  - Eliminado el doble filtrado y doble cálculo de distancias en `refreshUI()` mediante `matchesSearchQuery()`.
  - Añadido escape seguro de `]]>` en la exportación KML (`safeCdata()`).
  - Eliminados scripts auxiliares redundantes (`inject-firebase-key.py` y `validate-project.py`), integrando la validación e inyección directamente en `.github/workflows/build-apk.yml`.
  - Excluidos `assets/icon-1024.png` (no referenciado por la compilación ni el manifest), `manifest.json` duplicado con SVG y documentación obsoleta.
- **Correcciones conservadas:** reconciliación incremental de marcadores y popups (sin cierre involuntario al actualizar GPS/Firebase), `pendingProgrammaticBack` para evitar cierres por `popstate`, filtro de pulsación larga sobre marcadores/popups/controles e íconos PNG adaptativos y heredados.
- **Versionado centralizado:** `package.json` fijado en `13.0.0`, `scripts/configure-android.py` sincroniza automáticamente `versionCode 13` y `versionName "13.0.0"` en `android/app/build.gradle(.kts)`, y `www/sw.js` actualiza `CACHE_NAME` a `paradas-ruta-android-v14`.

## Despliegue en un nuevo repositorio de GitHub
1. Descomprima el contenido de este ZIP en la raíz del nuevo repositorio (incluyendo `.github/` y `.gitignore`).
2. En GitHub, acceda a **Settings → Secrets and variables → Actions → New repository secret** y cree el secret con nombre exacto `FIREBASE_API_KEY` y el valor de su API key de Firebase (los secrets no se heredan automáticamente entre repositorios).
3. Ejecute `git push` a la rama `main` (o lance el workflow manualmente desde la pestaña **Actions → Build Android APK (v14)**).
4. Descargue el artefacto `paradas-en-ruta-v14-debug-apk` y extraiga `app-debug.apk`.

## Novedades en v14
- **Pantalla de inicio (Splash Screen):** Muestra el ícono de la aplicación centrado y el título **Paradas en Ruta** en grande al abrir la app.
- **Configuración inicial (Onboarding):** Se ejecuta únicamente en el primer inicio luego de instalar la app, solicitando elegir el Alias desde la lista (`Lizardo`, `Caroli`, `Joaquín`, `Alonso`).
- **Lista de Alias en Configuración:** Selector desplegable con los mismos cuatro alias disponibles.
- **Nueva paleta de colores:** Tonos verde bosque/esmeralda (`#15803d`, `#166534`, `#22c55e`) combinados con contraste ámbar/dorado vial (`#d97706`, `#f59e0b`).
- **Íconos actualizados:** Íconos web y adaptativos Android recoloreados a la nueva paleta verde.
