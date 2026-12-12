// Puntea dintre hartă și planificatorul „Seara ta” (src/journey, Alexis).
//
// src/data/timing.js cere: „walkMin from the real coordinates (Razvan)”. Aici: minutele de
// mers între două locuri ale aplicației (id-urile din src/data/venues.js / mock.js), calculate
// pe graful pietonal REAL al hărții (logic/routing.js) — nu în linie dreaptă pe un layout fictiv.
// Aceeași semnătură ca makeWalkMin din timing.js: (a, b) => minute.
//
// Id-urile aplicației se traduc în puncte de pe hartă prin integration/appAreas.js, deci
// puntea rămâne corectă și când se schimbă coordonatele hărții.
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';
import { findRoute } from '../logic/routing';
import { selectionForArea } from './appAreas';

// Ceasuri: Journey lucrează în minute de la miezul nopții (22:15 = 1335, 01:30 = 1530);
// harta, în minute de la 18:00 (t = 0 → 18:00).
export const MAP_T0 = 18 * 60;
export const appMinuteToMapT = (min) => min - MAP_T0;
export const mapTToAppMinute = (t) => t + MAP_T0;

// Punctul de pe hartă al unui loc din aplicație (sau null dacă nu e pe hartă).
export function mapPointForArea(areaId) {
  const sel = selectionForArea(areaId);
  if (!sel) return null;
  const place = sel.type === 'poi' ? poiById[sel.id] : zoneById[sel.id];
  return place ? { x: place.x, y: place.y } : null;
}

// fallback(a, b): folosit pentru locurile care nu există pe hartă (estimarea veche).
export function makeMapWalkMin(fallback = () => 5) {
  const cache = new Map(); // graful e static → memorăm fiecare pereche
  return (a, b) => {
    if (!a || !b || a === b) return 0;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (cache.has(key)) return cache.get(key);
    const from = mapPointForArea(a);
    const to = mapPointForArea(b);
    const route = from && to ? findRoute(from, to, 'fast') : null;
    const minutes = route ? Math.max(1, Math.round(route.minutes)) : fallback(a, b);
    cache.set(key, minutes);
    return minutes;
  };
}
