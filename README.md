# Ruta5-NS v17 — Capacitor Android

Evolución incremental de la base v16. Se conserva la aplicación web empaquetada con Capacitor, Firebase Realtime Database y el formato histórico de POI. No se migra a Kotlin/Compose.

## Stack

- Capacitor 7.4.3, JavaScript ES modules, HTML y CSS.
- Leaflet 1.9.4 + Leaflet.markercluster 1.5.3.
- Firebase Realtime Database 13.5.1.
- Almacenamiento local de compatibilidad: `localStorage` (prefijos `paradas_ruta_cache_` y `paradas_ruta_prefs_v6`).
- Plugins Android propios: alertas de proximidad en foreground service y exportación SAF.
- Gradle Wrapper fijado a 8.10.2 en el workflow.

> Nota de auditoría: la aplicación ejecutable v16 usa `localStorage` para su caché principal. Los módulos `storage.js` e `IndexedDB` no están conectados desde `app.js` en esta base. Esta entrega no cambia silenciosamente el mecanismo de persistencia ni migra los datos existentes.

## Configuración local

Requisitos: Node.js 22, Python 3, JDK 21 y Android SDK.

```bash
npm install
npx cap add android   # solo la primera vez
npx cap sync android
python3 scripts/configure-android.py
```

`configure-android.py` instala los plugins Java propios, registra ambos plugins en `MainActivity`, agrega permisos y servicio al Manifest, copia íconos y fija Gradle 8.10.2.

## GitHub Actions

El workflow `.github/workflows/build-apk.yml` usa `actions/checkout@v5`, `setup-node@v5`, `setup-java@v5` y `upload-artifact@v5`. Construye `assembleDebug`. Gradle firma automáticamente el APK con la clave de depuración; no requiere keystore ni secretos de firma.

Secret requerido:

- `FIREBASE_API_KEY`

No se requieren `ANDROID_KEYSTORE_BASE64`, contraseñas ni alias de firma. El APK Debug queda firmado automáticamente con la clave de depuración generada por Gradle en el runner.

El `versionName` se deriva del tag `v*` o del número de ejecución (`17.0.<run_number>`). `versionCode` usa `170000 + run_number` para mantenerlo por encima de la versión 16. El commit corto y la versión se inyectan en el panel de diagnóstico.

**Nota:** este APK sirve para instalación y pruebas. Para distribuir una versión Release o publicar en Google Play se necesitará configurar una firma de lanzamiento permanente.

## Firebase

`database.rules.json` valida tipos y campos históricos o nuevos, pero mantiene `.read` y `.write` abiertos para no romper el modelo actual de uso sin autenticación. **Estas reglas no protegen contra escrituras de terceros**. Para restringir acceso real se requiere implementar Firebase Authentication y migrar reglas a `auth != null`; no se activa aquí porque cambiaría el modelo de acceso de v16.

La API key de Firebase es visible en el cliente Android; su almacenamiento como Secret evita incluirla en el repositorio, pero no la convierte en un secreto de seguridad. La protección de datos debe basarse en reglas y autenticación.

Los campos originales (`lugar`, `tipoParada`, `km`, `lat`, `lng`, `gps`, `sentido`, `author`, `createdAt`) se conservan. Se agregan `updatedAt`, `updatedAtMs` y `updatedBy` como campos opcionales.

## Pruebas

```bash
npm test
node --check www/js/app.js
```

Las pruebas unitarias cubren normalización GPS, sentido inferido, avance por KM, validación de POI/sala y detección de duplicados.

## Corrección v17.3 — Plugin SAF

`native/android/DocumentFilesPlugin.java` importa `androidx.activity.result.ActivityResult`, conforme a la API de Capacitor Android 7.4.3. El tipo `com.getcapacitor.ActivityResult` no existe y provocaba el error `cannot find symbol` durante `compileDebugJavaWithJavac`. El callback `@ActivityCallback` y el flujo `ACTION_CREATE_DOCUMENT` se mantienen sin cambios funcionales.

## Funcionalidades añadidas en esta versión

- Filtro automático de sentido basado en rumbo GPS, con selector manual que prevalece.
- Distancia geodésica y radio máximo configurable.
- Enlaces directos de Waze y Google Maps con coordenadas exactas.
- GPS adaptativo en primer plano y aviso explícito cuando se muestra la ubicación de respaldo.
- Caché offline de tiles con límite por cantidad aproximada y limpieza manual.
- Importación JSON/KML con validación y vista previa de nuevos, duplicados y errores.
- Metadatos de edición y cola local de operaciones pendientes para reintento.
- Respaldo de salas presentes en caché local y exportación filtrada / por rango KM.
- Exportación Android mediante Storage Access Framework.
- Foreground Service Android para alertas de estaciones de servicio y áreas de descanso.
- Clustering Leaflet, búsqueda con debounce, modo carretera y Wake Lock.
- Diagnóstico básico y exportación del registro local de errores.
- Build Debug firmado automáticamente por Gradle y versionado de CI; no requiere keystore propio.

## Limitaciones conocidas

1. La estimación de sentido usa el rumbo instantáneo del GPS. En detenciones o velocidades bajas puede no existir heading fiable; el selector manual permite corregirlo.
2. El GPS adaptativo web se ejecuta mientras Android mantiene activa la WebView. El seguimiento GPS continuo en segundo plano depende del servicio nativo de alertas y no sustituye un servicio permanente de navegación.
3. La caché de mapas limita cantidad de tiles, no bytes exactos; no hay precarga automática de un corredor completo. Se cachean proveedores abiertos compatibles (OSM/Esri/CARTO/OpenTopo); Google Maps no se guarda offline.
4. La exportación completa incluye salas guardadas en caché local, no enumera salas remotas desconocidas en Firebase.
5. La cola local registra escrituras que fallan y las reintenta al recuperar conectividad. No reemplaza un protocolo transaccional multiusuario ni resuelve todos los conflictos simultáneos con LWW.
6. El panel de diagnóstico no puede consultar de forma uniforme todos los permisos de Android desde la WebView; muestra permisos/estados observables y datos GPS disponibles.
7. Las reglas Firebase son de validación de esquema, no de control de acceso, mientras la aplicación siga sin autenticación.
