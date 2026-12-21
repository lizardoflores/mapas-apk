# Corrección de alerta Secret Scanning en `lizardoflores/mapas-apk`

## Origen de la alerta
- Repositorio: `lizardoflores/mapas-apk`
- Tipo: `Google API Key`
- Ubicación reportada por GitHub: `www/index.html#L1445` (commit `b624e6f8`)
- En la base v9 (`_v9_build/index.html`), la misma clave figuraba en la línea 1976 dentro de `firebaseConfig.apiKey`.

## Cambios incluidos en este paquete
| Archivo | Cambio |
| --- | --- |
| `www/index.html` | Reemplaza la clave literal por `__FIREBASE_API_KEY__` (v10; una sola línea modificada). |
| `scripts/inject-firebase-key.py` | Inyecta `FIREBASE_API_KEY` desde entorno únicamente en `android/app/src/main/assets/public/index.html`, valida formato, impide modificar `www/index.html` por defecto y nunca imprime el valor real. |
| `scripts/validate-project.py` | Añade escaneo de secretos en archivos de texto, verificación exacta del placeholder y modo `--verify-injected <ruta>`. |
| `.github/workflows/build-apk.yml` | Añade `permissions: contents: read`, paso de inyección con `${{ secrets.FIREBASE_API_KEY }}` y verificación post-inyección antes de `./gradlew assembleDebug`. |
| `.gitignore` | Excluye `android/`, `dist/`, `node_modules/`, `.env`, `*.local`, `*.apk`, `*.jks`, `*.keystore` y `google-services.json`. |
| `package.json` | Agrega el script `inject:key`. |

## Pasos de aplicación
1. **Crear el secret en GitHub:**
   - Ir a `Settings` → `Secrets and variables` → `Actions` → `New repository secret`.
   - Nombre: `FIREBASE_API_KEY`.
   - Valor: la clave de Firebase Web vigente (idealmente tras rotar o restringir la anterior en Google Cloud).
2. **Aplicar los archivos al repositorio `lizardoflores/mapas-apk`:**
   - Si el repositorio ya tiene la estructura v10 (`scripts/MainActivity.java.tpl`, `android-icons/drawable/splash_logo.png`, `www/icons/*`), extraer el contenido de este ZIP en la raíz del repositorio reemplazando los archivos existentes.
   - Si el repositorio todavía está en v8 (`www/index.html#L1445`), NO sobrescribir solo `www/index.html` sin el resto de archivos v10; en su lugar, aplicar el cambio de una línea (`apiKey: "__FIREBASE_API_KEY__",`) en el `www/index.html` de v8 e incorporar `.github/workflows/build-apk.yml` adaptado, `scripts/inject-firebase-key.py`, `scripts/validate-project.py` y `.gitignore`.
3. **Validar localmente antes de `git push`:**
   ```bash
   python3 scripts/validate-project.py
   ```
   Debe terminar con `Validación completa sin errores.` y `0` secretos detectados.
4. **Compilar y verificar en GitHub Actions:**
   - Realizar `commit` y `push` a `main` (o ejecutar `Run workflow` en `Actions`).
   - Confirmar en verde los pasos `Validate project files, secrets and JS syntax`, `Inject Firebase API Key into Android assets`, `Verify injected Android assets and clean repository sources` y `Build Debug APK`.
5. **Cerrar riesgo real en Google Cloud, Firebase y GitHub:**
   - En Google Cloud Console (`APIs & Services` → `Credentials`), restringir la clave (o rotarla y revocar la expuesta) únicamente a las APIs necesarias de Firebase.
   - En Firebase Console (`Realtime Database` → `Rules`), asegurar reglas acordes al proyecto `mapas-90c5f` (la `apiKey` web es un identificador de cliente; tras compilar el APK siempre es extraíble del paquete `app-debug.apk`).
   - En GitHub, revisar y cerrar la alerta en `https://github.com/lizardoflores/mapas-apk/security/secret-scanning/1`.
   - Opcional (solo si se requiere limpiar el historial público): reescribir el commit `b624e6f8` con `git filter-repo` y ejecutar `git push --force`.

## Uso fuera del APK (compilación web local)
Para generar una copia web utilizable sin alterar `www/index.html`:
```bash
mkdir -p dist && cp -r www/* dist/
export FIREBASE_API_KEY="AIzaSy..."
python3 scripts/inject-firebase-key.py --target dist/index.html
python3 scripts/validate-project.py --verify-injected dist/index.html
```
