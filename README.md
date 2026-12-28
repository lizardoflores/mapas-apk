# Ruta5-NS v16.6 — Mejoras sobre base v16.5 (Capacitor / Leaflet)

Paquete modular construido sobre la base **Ruta5-NS-v16.5-capacitor-patch-v2** (Capacitor + Leaflet + Firebase RTDB), sin portar a Android nativo.

## Nuevas capacidades incluidas

1. **Distancia real por carretera (`www/js/ruta5-geometry.js`):** Polilínea de referencia de la Ruta 5 Chile (La Serena – Santiago – Puerto Montt) para calcular kilómetros restantes por carretera (`distanciaPorCarreteraKm`) y proyección sobre el eje vial (`proyectarEnRuta5`).
2. **Detección de sentido estabilizada (`www/js/sentido-auto.js`):** Usa el rumbo real del tramo de Ruta 5 más cercano (en lugar del corte fijo 90°–270°) y estabiliza la detección mediante una ventana móvil de 5 lecturas GPS con consenso mayoritario.
3. **Alertas de proximidad por carretera (`www/js/proximity-alerts.js`):** Calcula la distancia real por carretera y verifica mediante `estaPorDelante()` que el POI esté por delante del vehículo antes de disparar la alerta (radio 5 km).
4. **Favoritos y POIs visitados (`www/js/poi-state.js`):** Persistencia local para marcar favoritos y paradas visitadas, con estilos visuales diferenciados para marcadores Leaflet (`obtenerEstiloMarcador`).
5. **Descarga de datos de viaje y sincronización offline (`www/js/poi-state.js`):** Guarda localmente todos los POIs de una sala antes de salir (`descargarDatosViaje`) y encola modificaciones sin conexión para enviarlas automáticamente al recuperar Internet (`iniciarAutoSync`).
6. **Detección de POIs cercanos y vista de lista (`www/js/nearby-and-list.js`):** Identifica las paradas más relevantes próximas al vehículo y genera una lista ordenada por kilometraje o distancia real por carretera.
7. **Modo pantalla completa (`www/js/fullscreen-mode.js`):** Oculta controles secundarios (`body.r5-fullscreen`) para maximizar el área del mapa.
8. **CI/CD y configuración:** Conserva `www/js/navigation.js`, `www/js/firebase.js`, `www/sw.js` (precaché de todos los módulos nuevos), `scripts/configure-android.py`, `database.rules.json` y `.github/workflows/build-apk.yml` (con caché de Gradle y versionado incremental desde `16.5`).

## Integración rápida

Copiar los archivos sobre la raíz del proyecto `Ruta5-NS-v16.5-capacitor-patch-v2` e importar las funciones necesarias desde `www/js/app.js`.
