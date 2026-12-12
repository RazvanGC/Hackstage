// Proiecția GPS (lng, lat) → coordonatele lumii hărții (unități "u", 1 u = 0,5 m).
//
// Harta oficială NIBIRU (nibiru.net/harta) dă clădirile, suprafețele și standurile în
// WGS84. Le aducem în sistemul hărții noastre astfel:
//   1. proiecție echirectangulară locală în jurul ORIGIN (eroare < 1 cm pe 2 km);
//   2. rotație cu ROTATION_DEG: complexul e construit pe o grilă rotită cu ~20° față de
//      nord (orientarea dominantă a clădirilor) — după rotire aleile sunt orizontale /
//      verticale, iar complexul umple ecranul ca un dreptunghi;
//   3. scară 2 u / m și o translație (OFFSET_M) ca toate coordonatele complexului să fie pozitive.
// Axele rezultate: x ≈ spre est-sud-est (spre mare), y ≈ spre sud-sud-vest (spre Costinești).
//
// Aceeași funcție se folosește la rulare pentru poziții GPS reale (ex. locația utilizatorului),
// deci orice coordonată GPS din backend ajunge exact peste clădirea corectă.

export const ORIGIN = { lng: 28.642, lat: 43.9655 };
export const ROTATION_DEG = 20;
export const UNITS_PER_METER = 2;
export const OFFSET_M = { x: 150, y: 150 };

const RAD = Math.PI / 180;
const phi = ORIGIN.lat * RAD;
// metri pe grad (elipsoid WGS84, formula seriei)
const M_PER_DEG_LAT = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
const M_PER_DEG_LNG = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);
const COS = Math.cos(ROTATION_DEG * RAD);
const SIN = Math.sin(ROTATION_DEG * RAD);

// GPS → lume
export function toWorld(lng, lat) {
  const ex = (lng - ORIGIN.lng) * M_PER_DEG_LNG; // est, metri
  const sy = -(lat - ORIGIN.lat) * M_PER_DEG_LAT; // sud, metri
  const x = ex * COS + sy * SIN;
  const y = -ex * SIN + sy * COS;
  return { x: (x + OFFSET_M.x) * UNITS_PER_METER, y: (y + OFFSET_M.y) * UNITS_PER_METER };
}

// lume → GPS (inversa exactă)
export function toLngLat(wx, wy) {
  const x = wx / UNITS_PER_METER - OFFSET_M.x;
  const y = wy / UNITS_PER_METER - OFFSET_M.y;
  const ex = x * COS - y * SIN;
  const sy = x * SIN + y * COS;
  return { lng: ORIGIN.lng + ex / M_PER_DEG_LNG, lat: ORIGIN.lat - sy / M_PER_DEG_LAT };
}
