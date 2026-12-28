/**
 * Ruta5-NS (Capacitor) - Geometría de referencia de la Ruta 5 Chile
 * Permite proyectar puntos sobre el eje vial, calcular distancia real por carretera
 * y determinar si un POI se encuentra por delante del vehículo.
 */

// Nodos principales de la Ruta 5 (La Serena -> Santiago -> Puerto Montt) con km de referencia
export const RUTA5_NODOS = [
  { nombre: 'La Serena', lat: -29.9027, lng: -71.2519, kmNorte: 472 },
  { nombre: 'Coquimbo / Tongoy', lat: -30.2564, lng: -71.4912, kmNorte: 408 },
  { nombre: 'Socos / Ovalle', lat: -30.7289, lng: -71.4956, kmNorte: 371 },
  { nombre: 'Huentelauquén', lat: -31.5736, lng: -71.5469, kmNorte: 266 },
  { nombre: 'Los Vilos / Pichidangui', lat: -32.1381, lng: -71.5297, kmNorte: 204 },
  { nombre: 'La Ligua / Quebradilla', lat: -32.4533, lng: -71.2361, kmNorte: 143 },
  { nombre: 'Llay-Llay', lat: -32.8406, lng: -70.9553, kmNorte: 84 },
  { nombre: 'Lampa', lat: -33.2414, lng: -70.7931, kmNorte: 28 },
  { nombre: 'Santiago (km 0)', lat: -33.4489, lng: -70.6693, kmNorte: 0 },
  { nombre: 'Buin / Paine', lat: -33.7322, lng: -70.7417, kmNorte: -32 },
  { nombre: 'Rancagua', lat: -34.1708, lng: -70.7444, kmNorte: -85 },
  { nombre: 'San Fernando', lat: -34.5853, lng: -70.9897, kmNorte: -138 },
  { nombre: 'Curicó', lat: -34.9828, lng: -71.2394, kmNorte: -191 },
  { nombre: 'Talca', lat: -35.4264, lng: -71.6553, kmNorte: -255 },
  { nombre: 'Linares', lat: -35.8453, lng: -71.5978, kmNorte: -302 },
  { nombre: 'Parral', lat: -36.1431, lng: -71.8256, kmNorte: -341 },
  { nombre: 'Chillán', lat: -36.6067, lng: -72.1034, kmNorte: -403 },
  { nombre: 'Los Ángeles', lat: -37.4697, lng: -72.3536, kmNorte: -512 },
  { nombre: 'Victoria', lat: -38.2333, lng: -72.3333, kmNorte: -611 },
  { nombre: 'Temuco', lat: -38.7359, lng: -72.5904, kmNorte: -675 },
  { nombre: 'Loncoche', lat: -39.3667, lng: -72.6333, kmNorte: -754 },
  { nombre: 'Osorno', lat: -40.5740, lng: -73.1335, kmNorte: -918 },
  { nombre: 'Puerto Varas', lat: -41.3195, lng: -72.9854, kmNorte: -1009 },
  { nombre: 'Puerto Montt', lat: -41.4693, lng: -72.9424, kmNorte: -1028 }
];

export function distanciaHaversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLng = (lng2 - lng1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calcularRumboGrados(lat1, lng1, lat2, lng2) {
  const phi1 = lat1 * (Math.PI / 180);
  const phi2 = lat2 * (Math.PI / 180);
  const dLambda = (lng2 - lng1) * (Math.PI / 180);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

// Distancia acumulada sobre la polilínea (0 = La Serena, creciente hacia Puerto Montt)
const LONGITUD_ACUMULADA = (() => {
  const acc = [0];
  for (let i = 1; i < RUTA5_NODOS.length; i++) {
    const d = distanciaHaversineKm(
      RUTA5_NODOS[i - 1].lat,
      RUTA5_NODOS[i - 1].lng,
      RUTA5_NODOS[i].lat,
      RUTA5_NODOS[i].lng
    );
    acc.push(acc[i - 1] + d);
  }
  return acc;
})();

/**
 * Proyecta una coordenada (lat, lng) sobre el segmento más cercano de Ruta 5.
 * progressKm crece en sentido Norte-Sur (0 en La Serena -> ~1480 km en Puerto Montt).
 */
export function proyectarEnRuta5(lat, lng) {
  let mejor = {
    segmentIndex: 0,
    t: 0,
    progressKm: 0,
    distAlEjeKm: Infinity,
    segmentBearingNS: 180,
    projLat: RUTA5_NODOS[0].lat,
    projLng: RUTA5_NODOS[0].lng
  };

  for (let i = 0; i < RUTA5_NODOS.length - 1; i++) {
    const a = RUTA5_NODOS[i];
    const b = RUTA5_NODOS[i + 1];

    // Proyección aproximada en plano equirectangular local
    const cosLat = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
    const ax = a.lng * cosLat;
    const ay = a.lat;
    const bx = b.lng * cosLat;
    const by = b.lat;
    const px = lng * cosLat;
    const py = lat;

    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    let t = lenSq > 0 ? ((px - ax) * vx + (py - ay) * vy) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));

    const projLat = a.lat + t * (b.lat - a.lat);
    const projLng = a.lng + t * (b.lng - a.lng);
    const dist = distanciaHaversineKm(lat, lng, projLat, projLng);

    if (dist < mejor.distAlEjeKm) {
      const segLenKm = LONGITUD_ACUMULADA[i + 1] - LONGITUD_ACUMULADA[i];
      mejor = {
        segmentIndex: i,
        t,
        progressKm: LONGITUD_ACUMULADA[i] + t * segLenKm,
        distAlEjeKm: dist,
        segmentBearingNS: calcularRumboGrados(a.lat, a.lng, b.lat, b.lng),
        projLat,
        projLng
      };
    }
  }
  return mejor;
}

/**
 * Calcula la distancia real aproximada por carretera siguiendo la Ruta 5.
 * Si alguno de los puntos está muy lejos del corredor (> 40 km), usa Haversine * 1.18.
 */
export function distanciaPorCarreteraKm(lat1, lng1, lat2, lng2) {
  const p1 = proyectarEnRuta5(lat1, lng1);
  const p2 = proyectarEnRuta5(lat2, lng2);

  if (p1.distAlEjeKm > 40 || p2.distAlEjeKm > 40) {
    return distanciaHaversineKm(lat1, lng1, lat2, lng2) * 1.18;
  }

  const distSobreEje = Math.abs(p2.progressKm - p1.progressKm);
  // Factor de sinuosidad vial leve (1.03) + aproximación lateral al eje
  return distSobreEje * 1.03 + p1.distAlEjeKm + p2.distAlEjeKm;
}

/**
 * Verifica si un POI se encuentra por delante del vehículo según el sentido activo.
 * Tolerancia de 0.15 km para no descartar paradas justo al pasar frente a ellas.
 */
export function estaPorDelante(latActual, lngActual, poiLat, poiLng, sentido, toleranciaKm = 0.15) {
  const pActual = proyectarEnRuta5(latActual, lngActual);
  const pPoi = proyectarEnRuta5(poiLat, poiLng);
  const delta = pPoi.progressKm - pActual.progressKm; // > 0 significa más al sur

  if (sentido === 'Norte-Sur') {
    return delta >= -toleranciaKm;
  }
  if (sentido === 'Sur-Norte') {
    return delta <= toleranciaKm;
  }
  return true;
}
