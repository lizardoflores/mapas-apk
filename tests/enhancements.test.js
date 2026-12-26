import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCoordinates, inferTravelSense, signedKmDelta, normalizePoi, previewImport, validateRoomCode, distanceKm } from '../www/js/enhancements.js';

test('normaliza coordenadas y rechaza rangos inválidos', () => {
  assert.deepEqual(normalizeCoordinates('-33.5, -70.7'), { lat: -33.5, lng: -70.7 });
  assert.equal(normalizeCoordinates('100, 0'), null);
});
test('infiere sentido desde rumbo cardinal', () => {
  assert.equal(inferTravelSense(180), 'Norte-Sur');
  assert.equal(inferTravelSense(0), 'Sur-Norte');
});
test('calcula km hacia delante según sentido', () => {
  assert.equal(signedKmDelta(100, 120, 'Norte-Sur'), 20);
  assert.equal(signedKmDelta(100, 80, 'Sur-Norte'), 20);
});
test('valida sala y esquema POI sin perder campos heredados', () => {
  assert.equal(validateRoomCode('Ruta Sur'), 'ruta-sur');
  assert.equal(validateRoomCode(''), null);
  const p = normalizePoi({ LUGAR: 'Copec', 'TIPO PARADA': 'Estación de servicio', KM: '120', GPS: '-33,-70', SENTIDO: 'Norte-Sur' }, 'Lizardo', 1000);
  assert.equal(p.poi.lugar, 'Copec');
  assert.equal(p.poi.updatedBy, 'Lizardo');
});
test('detecta duplicados por nombre/sentido y distancia', () => {
  const base = normalizePoi({ lugar: 'Copec', km: 120, gps: '-33,-70', sentido: 'Norte-Sur' }).poi;
  const result = previewImport([{ lugar: 'Copec', km: 121, gps: '-33.0001,-70', sentido: 'Norte-Sur' }], [base], 'Lizardo');
  assert.equal(result.duplicates.length, 1);
  assert.ok(distanceKm(base, base) < 0.001);
});
