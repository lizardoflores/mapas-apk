# Ruta5-NS (v1)

Aplicación Android 100% nativa en **Kotlin + Jetpack Compose (Material 3)** para la gestión y visualización de Puntos de Interés (POIs) de la **Ruta 5 de Chile**, conectada en tiempo real a Firebase Realtime Database y basada en mapas **OpenStreetMap (`osmdroid`)**.

## Stack Tecnológico
- **Lenguaje:** Kotlin 2.0.21
- **UI:** Jetpack Compose + Material 3 (esquema de colores claros por defecto)
- **Arquitectura:** MVVM + StateFlow + Corrutinas
- **Mapas:** OpenStreetMap nativo vía `osmdroid` con 5 capas seleccionables:
  1. OSM Estándar
  2. Carto Claro (Voyager)
  3. Carto Minimalista (Positron)
  4. OpenTopoMap (Relieve)
  5. Satélite (Esri World Imagery)
- **Base de datos remota:** Firebase Realtime Database (`mapas-90c5f`) con persistencia offline activada
- **Preferencias y caché local:** Jetpack DataStore
- **Ubicación:** `FusedLocationProviderClient` con respaldo en `LocationManager` y coordenadas de fallback `-33.495, -70.713`
- **Importación/Exportación:** Storage Access Framework (SAF) para archivos `.json` y `.kml`
- **CI/CD:** GitHub Actions con compilación y publicación automática del APK en Releases

## Estructura del Proyecto
```text
Ruta5-NS/
├── .github/workflows/build-apk.yml
├── app/
│   ├── build.gradle.kts
│   ├── proguard-rules.pro
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/lizardo/ruta5pois/
│       └── res/
├── gradle/
│   ├── libs.versions.toml
│   └── wrapper/gradle-wrapper.properties
├── build.gradle.kts
├── gradle.properties
├── settings.gradle.kts
└── .gitignore
```

## Funcionalidades
1. **Mapa interactivo nativo** con marcadores diferenciados por `tipoParada`, selector de 5 capas y botón de centrado GPS.
2. **Filtros** por sala (individual o combinada), sentido (`Norte-Sur`, `Sur-Norte`, `Todos`), categoría y búsqueda por texto.
3. **Lista redimensionable** (colapsada, media, ampliada) sincronizada con el mapa; al tocar un elemento hace zoom máximo sobre sus coordenadas.
4. **Menú de configuración** (engranaje) para alias de usuario, creación de nuevos POIs, importación `.json` multi-sala y exportación a `.json` y `.kml`.
5. **Editor nativo de POIs** (crear, editar, mover de sala y eliminar) con sincronización en tiempo real en Firebase.

## Configuración de Firebase y GitHub Actions

### Secrets del repositorio
En **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Obligatorio | Descripción |
| :--- | :--- | :--- |
| `FIREBASE_API_KEY` | Sí (si no usas `google-services.json`) | API Key del proyecto `mapas-90c5f`. |
| `GOOGLE_SERVICES_JSON` | Opcional | Contenido de `app/google-services.json` codificado en Base64. |

### Desarrollo local
Crear `local.properties` en la raíz del proyecto:
```properties
sdk.dir=/ruta/a/tu/Android/Sdk
FIREBASE_API_KEY=TU_API_KEY
FIREBASE_PROJECT_ID=mapas-90c5f
FIREBASE_DATABASE_URL=https://mapas-90c5f-default-rtdb.firebaseio.com
```

### Gradle Wrapper
Si el repositorio aún no contiene `gradlew`, `gradlew.bat` ni `gradle/wrapper/gradle-wrapper.jar`, genéralos una sola vez antes del primer push ejecutando en la raíz del proyecto:
```bash
gradle wrapper --gradle-version 8.10.2
```
o abriendo la carpeta en Android Studio y ejecutando **Sync Project with Gradle Files**.

## Publicación en GitHub
```bash
git init
git add .
git commit -m "Migracion nativa Ruta5-NS v1"
git branch -M main
git remote add origin https://github.com/<usuario>/Ruta5-NS.git
git push -u origin main
```

Cada push a `main` o `master` compilará y publicará automáticamente `Ruta5-NS-v1.apk` en la pestaña **Releases** (`v1.<run_number>`).
