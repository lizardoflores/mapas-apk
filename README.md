# Ruta5-NS v16.16 — Parche incremental (Iconos y Tema Claro)

Cambios aplicados sobre la base `16.15-mapas-apk-main.zip`:

- **Iconos renovados (`android-icons/` y `www/icons/`):** 28 archivos PNG regenerados en todas las densidades Android (`mdpi` a `xxxhdpi`) y PWA (`192`, `512`, `maskable-512`) con azul claro principal (`#0EA5E9` / `#38BDF8` / `#0284C7`), contraste verde esmeralda (`#10B981` / `#059669`) y acentos naranjo (`#F97316`), manteniendo la zona segura adaptativa y versión monocromática para Android 13+.
- **Tema claro único en menús y configuraciones (`www/css/styles.css`, `www/js/app.js`, `www/index.html`):**
  - Eliminado `body.dark-ui` de `styles.css` y desactivado el cambio automático a modo oscuro al seleccionar capas satelitales o nocturnas en `setMapBaseLayer()`.
  - `color-scheme: light` y paleta unificada azul claro / verde esmeralda / naranjo en splash, onboarding, cabecera, HUD, lista, formularios y configuración.
  - `theme-color` fijado en `#0EA5E9` y `apple-mobile-web-app-status-bar-style` cambiado a `default`.
- **Consistencia de pines y GPS (`www/js/app.js`, `www/js/poi-state.js`):** Círculo de precisión GPS, estilos de estación de servicio, área de descanso, restaurante y estados por defecto/favorito alineados con la nueva paleta.
- **Versionado incremental (`package.json`, `www/sw.js`):** Incrementado a `16.16.0` y caché de Service Worker actualizada a `ruta5-ns-app-v16.16`.
