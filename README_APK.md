# Paradas en Ruta v8 — APK + Compatibilidad con Android Auto

## Arquitectura implementada
Android Auto no ejecuta WebView/HTML/Leaflet. Este proyecto conserva la app móvil v8 en `www/` y agrega una interfaz nativa basada en **Android for Cars App Library (`androidx.car.app:app:1.4.0`)** bajo la categoría **`POI`**:

1. **Mapa nativo con paradas (`PoiListScreen`):** Usa `PlaceListMapTemplate` con pines por categoría (`CarColor`), distancia dinámica (`DistanceSpan`), ubicación actual si el permiso GPS está concedido y límite adaptativo (`ConstraintManager`, fallback de 6 ítems).
2. **Detalle y navegación (`PoiDetailScreen`):** Usa `PaneTemplate` con botón **Navegar** que envía `CarContext.ACTION_NAVIGATE` (`geo:0,0?q=lat,lng(lugar)`) hacia Google Maps o Waze en la pantalla del vehículo.
3. **Filtro rápido (`FilterScreen`):** Usa `ListTemplate` con secciones para cambiar de **Ruta** (`Hacia Puerto Montt`, `Hacia La Serena` o grupo personalizado activo) y **Sentido** (`Todos los sentidos`, `Norte-Sur`, `Sur-Norte`).
4. **Sincronización híbrida (`ParadasSyncPlugin` + REST Firebase):**
   - El plugin Capacitor `ParadasSync` copia el grupo activo, filtros y caché JSON desde el WebView hacia `SharedPreferences` (`paradas_auto_prefs`).
   - En paralelo, `PoiRepository` consulta directamente `https://mapas-90c5f-default-rtdb.firebaseio.com/rooms/<grupo>/paradas.json` y mantiene caché local offline.

## Activación en el teléfono para probar (APK debug / sideload)
1. Abrir la app **Paradas en Ruta** al menos una vez en el teléfono y conceder permiso de **Ubicación** (para que Android Auto muestre tu posición y ordene por distancia).
2. En el teléfono: **Ajustes > Android Auto > Versión** (pulsar 10 veces para habilitar modo desarrollador).
3. En el menú superior derecho de Android Auto: **Ajustes de desarrollador > Fuentes desconocidas** (activar).
4. Reiniciar el servicio o reconectar el teléfono al vehículo (o probar con Desktop Head Unit).
5. **Distribución futura en Google Play:** Antes de publicar en Play Store, reemplazar `HostValidator.ALLOW_ALL_HOSTS_VALIDATOR` en `ParadasCarAppService.java` por una lista de hosts permitidos (`R.array.hosts_allowlist_sample` / `HostValidator.Builder`).

## Nota sobre GitHub Actions
El flujo `.github/workflows/build-apk.yml` ejecuta `python3 scripts/configure-android.py` después de `npx cap sync android`, aplicando manifiesto, `androidx.car.app:app:1.4.0`, `minSdkVersion >= 23`, recursos XML, clases Java e íconos adaptativos antes de compilar `app-debug.apk`.
