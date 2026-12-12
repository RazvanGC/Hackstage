// Distanțe, formatare și geometrie simplă (pe JS thread).
import { METERS_PER_UNIT, WALK_SPEED_MPS } from '../constants';
import { ZONES } from '../data/zones';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const toMeters = (units) => units * METERS_PER_UNIT;

// Minute de mers pentru o distanță în unități de lume (viteză liberă).
export const walkMinutes = (units) => toMeters(units) / WALK_SPEED_MPS / 60;

export function formatDistance(units) {
  const m = toMeters(units);
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatMinutes(min) {
  if (min < 1) return '< 1 min';
  return `${Math.round(min)} min`;
}

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Zona de aglomerație care conține punctul (cea mai apropiată, în raza ei).
export function zoneAt(x, y) {
  let best = null;
  let bestScore = Infinity;
  for (const z of ZONES) {
    const d = Math.hypot(z.x - x, z.y - y);
    const score = d / z.r;
    if (score < 1.15 && score < bestScore) {
      best = z;
      bestScore = score;
    }
  }
  return best;
}

// Elimină diacriticele, pentru căutare tolerantă ("berarie" găsește "Berăria").
export const normalize = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
