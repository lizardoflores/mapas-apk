# Matriz de implementación v17 — Opción A (Capacitor)

| Nº | Mejora solicitada | Estado en esta entrega | Implementación / límite |
|---:|---|---|---|
| 1 | Filtro automático por sentido | Implementada | Rumbo GPS infiere Norte-Sur / Sur-Norte; filtro manual tiene prioridad. |
| 2 | Distancia y KM adelante | Parcial | Distancia geodésica y radio configurable. No se inventa un KM actual sin referencia GPS calibrada; orden por KM adelante requiere esa calibración. |
| 3 | Waze y Google Maps | Implementada | URLs con latitud/longitud exactas en tarjetas. |
| 4 | Alertas de proximidad | Implementada | Plugin Java + Foreground Service Android para estaciones de servicio y áreas de descanso; radio configurable. |
| 5 | GPS adaptativo | Parcial | Intervalos dinámicos en WebView; el ciclo puede suspenderse por el sistema cuando la app queda en segundo plano. |
| 6 | Caché offline de mapas | Parcial | Service Worker guarda tiles, limita cantidad aproximada y permite limpiar. No hay precarga de corredor ni límite real en MB. |
| 7 | Indicador de ubicación fallback | Implementada | Distingue GPS real y coordenada de respaldo. |
| 8 | Duplicados JSON/KML | Implementada | Valida esquema, proximidad/nombre/sentido y presenta resumen antes de importar. |
| 9 | Conflictos offline | Parcial | `updatedAt`, `updatedAtMs`, `updatedBy` y cola local de reintentos; no resuelve todas las ediciones concurrentes multiusuario. |
| 10 | Backup incremental | Parcial | Exporta sala activa y salas presentes en caché local; no enumera salas remotas desconocidas. |
| 11 | Compilación APK sin keystore propio | Implementada en CI | El workflow genera `assembleDebug`; Gradle firma automáticamente con la clave debug del runner. No es un APK Release para Google Play. |
| 12 | Versionado automático | Implementada | Run number / tag Git; commit y versión en diagnóstico. |
| 13 | Firebase Secrets y reglas | Parcial | API key inyectada desde Secret; `database.rules.json` valida estructura. Lectura/escritura siguen abiertas para compatibilidad sin Auth. |
| 14 | Tests unitarios | Base implementada | Cinco pruebas Node para coordenadas, sentido, KM, esquema y duplicados. |
| 15 | Estado Online/Offline/Sync | Parcial | Estado de red y contador de cola local; no contabiliza internals de la cola SDK de Firebase. |
| 16 | Clustering | Implementada | Leaflet.markercluster con carga por bloques y desactivación a zoom cercano. |
| 17 | Búsqueda y filtros | Implementada | Debounce, tipo, sentido y radio máximo; búsqueda por lugar, KM y tipo. |
| 18 | Modo carretera / pantalla activa | Implementada | Tipografía/controles ampliados y Wake Lock. |
| 19 | Trazabilidad de ediciones | Implementada | Alias y fecha/hora de última edición en el detalle del POI. |
| 20 | Diagnóstico técnico | Parcial | Plataforma, GPS, precisión, fallback, red, pendientes, tiles y versión/commit. No todos los permisos Android son consultables desde la WebView. |
| 21 | Salas | Implementada | Validación de nombre y preferencias/filtros preservados al cambiar sala. |
| 22 | Exportación selectiva | Implementada | JSON/KML según filtros y rango KM; Android usa SAF para guardar. |
| 23 | Errores y log | Parcial | Captura global/local y exportación del log; no todos los fallos muestran reintento interactivo. |
| 24 | Recomposición Compose | No aplica | Esta app no usa Compose, StateFlow ni MVVM. Se mantiene DOM modular; clustering y debounce reducen carga. |

## Fases

### Fase 1 — Lógica y compatibilidad web
- Modificados: `www/js/app.js`, `www/js/sw.js`, `www/index.html`, `www/css/styles.css`, `package.json`.
- Creados: `www/js/enhancements.js`, `tests/enhancements.test.js`.

### Fase 2 — Integración Android y entrega
- Modificados: `scripts/configure-android.py`, `.github/workflows/build-apk.yml`, `README.md`.
- Creados: `native/android/RouteAlertsPlugin.java`, `native/android/RouteAlertService.java`, `native/android/DocumentFilesPlugin.java`, `database.rules.json`.

### Fase 3 — Corrección de compatibilidad Capacitor 7.4.3 (v17.3)
- Corregido `native/android/DocumentFilesPlugin.java`: `ActivityResult` ahora se importa desde `androidx.activity.result.ActivityResult`, que es el tipo utilizado por `@ActivityCallback` y `Plugin.startActivityForResult` en Capacitor Android 7.4.3.
- Se conserva el flujo SAF `ACTION_CREATE_DOCUMENT`, la escritura UTF-8, la respuesta JS (`uri`, `saved`) y el manejo de cancelación/errores.
- `scripts/configure-android.py` copia el archivo corregido al proyecto Android generado durante CI, por lo que no se requiere modificar manualmente el directorio `android/`.
- Añadida prueba estática para impedir que vuelva a introducirse el import incorrecto.
- Validación local: 7 pruebas Node aprobadas y sintaxis Python validada. La compilación Gradle completa debe confirmarse en GitHub Actions; la instalación de dependencias npm en este entorno agotó el tiempo disponible.

### Fase 4 — Pendientes antes de considerar la suite completa
- Calibración del KM actual desde referencias de ruta fiables y orden direccional por KM.
- Precarga de tiles por corredor y control de caché en bytes reales.
- Protocolo LWW/merge transaccional de ediciones concurrentes y sincronización de la cola offline con confirmación remota.
- Inventario remoto de salas y backup global de Firebase.
- Auditoría de permisos Android completa, UX de reintento contextual y pruebas instrumentadas en dispositivo.
- Validación de compilación real en GitHub Actions; el APK Debug usa la firma automática de Gradle.
