/**
 * Ruta5-NS (Capacitor) - Configuración externalizada de Firebase
 * Los marcadores __FIREBASE_*__ se reemplazan en compilación mediante GitHub Secrets.
 */

export const FIREBASE_CONFIG = {
  apiKey: "__FIREBASE_API_KEY__",
  authDomain: "__FIREBASE_AUTH_DOMAIN__",
  databaseURL: "__FIREBASE_DATABASE_URL__",
  projectId: "__FIREBASE_PROJECT_ID__",
  storageBucket: "__FIREBASE_STORAGE_BUCKET__",
  messagingSenderId: "__FIREBASE_MESSAGING_SENDER_ID__",
  appId: "__FIREBASE_APP_ID__"
};

export function firebaseConfigLista() {
  return Object.values(FIREBASE_CONFIG).every(
    (v) => typeof v === 'string' && v.length > 0 && !v.startsWith('__FIREBASE_')
  );
}
