# Ruta5-NS

Aplicación móvil colaborativa para seguimiento de paradas y puntos de interés (POIs) en ruta, construida sobre **Capacitor Android**, **Leaflet 1.9.4** y **Firebase Realtime Database**.

---

## 1. Identificación y arquitectura base

| Parámetro | Detalle |
| :--- | :--- |
| **Nombre de la aplicación** | Ruta5-NS (anteriormente *Paradas en Ruta*) |
| **Identificador (`appId`)** | `com.lizardo.ruta5ns` |
| **Versión base** | `16.0.0` (con soporte de versionado incremental desde **`16.5`**, `versionCode: 1605`) |
| **Stack tecnológico** | Capacitor Android + HTML5 / CSS3 / JavaScript modular + Leaflet 1.9.4 |
| **Backend** | Firebase Realtime Database (`mapas-90c5f`) |
| **Almacenamiento local y caché** | IndexedDB / cola de sincronización offline y Service Worker (`www/sw.js`) |

---

## 2. Interfaz, experiencia de usuario y personalización

* **Pantalla de inicio (Splash):** Ícono centrado de la aplicación, título *Ruta5-NS* y barra de acento en paleta verde/ámbar.
* **Configuración inicial (Onboarding):** Selección obligatoria en el primer inicio (editable en ajustes) mediante alias predefinidos: `Lizardo`, `Caroli`, `Joaquín` y `Alonso`.
* **Cabecera flotante de controles:**
  * Botón **Wake Lock** para mantener la pantalla encendida durante la conducción.
  * Botón de **Configuración** (menú de ajustes).
  * Chip indicador de **Room / Ruta** activa con estado de sincronización en tiempo real (`Conectando...` / conectado).
  * Chip de estado de **GPS**.
  * Selector desplegable de **sentido de tránsito** (`sentidoFilter`).
* **Íconos Android:** Soporte para íconos adaptativos (`foreground`, `background`, `monochrome` con fondo `#166534`) y heredados (`ic_launcher`, `ic_launcher_round`).

---

## 3. Mapa, geolocalización y navegación

* **Mapa interactivo:** Basado en Leaflet 1.9.4 con selector de cinco capas de mapas OpenStreetMap y soporte de caché offline para tiles mediante Service Worker.
* **GPS en tiempo real:** Seguimiento adaptativo con permisos de ubicación precisa y aproximada (`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`), además de coordenadas de respaldo por defecto (`-33.495, -70.713`).
* **Detección de sentido y alertas de proximidad:**
  * Filtrado automático de POIs según el sentido de circulación (`Norte-Sur` / `Sur-Norte`) usando el rumbo GPS.
  * Cálculo de distancia Haversine y alertas de proximidad (5 km antes) con vibración y deduplicación de notificaciones.
* **Integración con navegadores externos:** Accesos directos a **Google Maps** y **Waze** (con `<queries>` declarados en `AndroidManifest.xml` para `com.google.android.apps.maps`, `com.waze` y esquemas `geo` / `https`).

---

## 4. Gestión de POIs y sincronización de datos

* **Esquema estructurado de paradas:** Campos `id`, `lugar`, `tipoParada`, `km`, `lat`, `lng`, `gps` y `sentido`.
* **Trabajo colaborativo por Rooms:** Agrupación y filtrado por salas/rutas (ej. *Hacia Puerto Montt*, *Hacia La Serena*) sincronizadas vía Firebase RTDB.
* **Validación en Firebase RTDB:** Reglas de estructura y tipos en `database.rules.json` para el proyecto `mapas-90c5f`.
* **Filtrado:** Por categoría (`tipoParada`) y sentido de tránsito (`sentidoFilter`).
* **Importación y exportación:** Soporte para archivos `.json` y `.kml` (exportación) y `.json` (importación).

---

## 5. Estructura modular del proyecto

| Ruta | Descripción |
| :--- | :--- |
| `www/index.html` | Vista principal, splash, onboarding y cabecera flotante. |
| `www/css/styles.css` | Estilos de la interfaz y controles sobre el mapa. |
| `www/js/app.js` | Orquestación general de la aplicación y estado de UI. |
| `www/js/firebase.js` | Conexión y configuración externalizada de Firebase RTDB. |
| `www/js/gps.js` | Seguimiento GPS en tiempo real. |
| `www/js/sentido-auto.js` | Detección automática de sentido de circulación y filtrado de POIs. |
| `www/js/proximity-alerts.js` | Cálculo Haversine y alertas de proximidad a 5 km. |
| `www/js/navigation.js` | Accesos directos de navegación hacia Google Maps y Waze. |
| `www/js/pois.js` | Gestión y renderizado de puntos de interés. |
| `www/js/storage.js` | Persistencia local, cola offline e importación/exportación. |
| `www/js/utils.js` | Utilidades compartidas. |
| `www/sw.js` | Service Worker para caché offline de recursos y tiles. |
| `scripts/configure-android.py` | Sincronización de permisos, `<queries>`, íconos y versión Android. |
| `database.rules.json` | Reglas de validación de datos para Firebase RTDB. |
| `.github/workflows/build-apk.yml` | Pipeline CI/CD de compilación y publicación en GitHub Actions. |

---

## 6. Compilación y distribución (CI/CD en GitHub Actions)

* **Workflow:** `.github/workflows/build-apk.yml` (Java 21 + Node.js 20 + Capacitor + Gradle).
* **Caché de Gradle:** Implementa `actions/cache@v4` sobre `~/.gradle/caches` y `~/.gradle/wrapper` para acelerar compilaciones y evitar límites `HTTP 429` de Maven Central.
* **Versionado automático incremental:**
  * Consulta los tags `v16.*` del repositorio.
  * Inicia en **`v16.5`** (`versionCode: 1605`) si no existen tags previos mayores o iguales.
  * Incrementa automáticamente el número menor en cada compilación posterior (`v16.6`, `v16.7`, etc.) mediante `APP_VERSION_NAME` y `APP_VERSION_CODE`.
* **Seguridad y Secrets:**
  * Verifica que no existan API keys literales (`AIza...`) en el repositorio.
  * Inyecta `secrets.FIREBASE_API_KEY` en tiempo de compilación sobre los archivos empaquetados en `android/app/src/main/assets/public/js/`.
* **Artefactos y Releases:** Genera `Ruta5-NS-v<VERSION>.apk`, lo sube como artefacto de Actions y publica automáticamente el GitHub Release correspondiente con el tag `v<VERSION>`.
