import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../native/android/DocumentFilesPlugin.java', import.meta.url), 'utf8');

test('DocumentFilesPlugin usa ActivityResult de AndroidX compatible con Capacitor 7', () => {
  assert.match(source, /import androidx\.activity\.result\.ActivityResult;/);
  assert.doesNotMatch(source, /import com\.getcapacitor\.ActivityResult;/);
  assert.match(source, /@ActivityCallback\s+private void saveDocumentResult\(PluginCall call, ActivityResult result\)/);
});

test('DocumentFilesPlugin conserva la exportación SAF y la respuesta al cliente', () => {
  assert.match(source, /Intent\.ACTION_CREATE_DOCUMENT/);
  assert.match(source, /startActivityForResult\(call, intent, "saveDocumentResult"\)/);
  assert.match(source, /openOutputStream\(uri\)/);
  assert.match(source, /resultData\.put\("saved", true\)/);
});
