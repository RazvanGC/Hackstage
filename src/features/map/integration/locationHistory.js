// Location History Provider (spec. 2.0 §15) — DOAR cu acordul utilizatorului.
// Furnizează modulului Daily Recap al echipei: traseul zilei, distanța, timpul pe
// zone, locațiile vizitate, activitățile spontane și întâlnirile CONFIRMATE.
// Istoricul e privat și poate fi șters. Nu deducem certitudini din simple treceri:
// o vizită se înregistrează doar după o staționare minimă.
import { ME } from '../data/friends';
import { POIS } from '../data/pois';
import { zoneById } from '../data/zones';
import { friendPosition } from '../sim/friends';
import { ACTIVITY_SCRIPTS, activityIntensity } from '../sim/livePulse';
import { toMeters, zoneAt } from '../logic/geo';

const MIN_VISIT = 6; // minute de staționare lângă o locație ca să conteze drept vizită
const VISIT_RADIUS = 55;

// from: minutul de la care pornește istoricul (după o ștergere); t: ora curentă.
export function buildDayHistory(t, { from = 0, meetings = [] } = {}) {
  const path = [];
  let distance = 0;
  const zoneMinutes = {};
  const near = {}; // poiId → [start, end]
  const visits = [];
  const acts = {};
  let prev = null;
  for (let m = from; m <= t; m++) {
    const p = friendPosition(ME, m);
    path.push([p.x, p.y]);
    if (prev) distance += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
    const z = zoneAt(p.x, p.y);
    if (z) zoneMinutes[z.id] = (zoneMinutes[z.id] || 0) + 1;
    POIS.forEach((poi) => {
      if (poi.category === 'meeting') return;
      const inside = Math.hypot(poi.x - p.x, poi.y - p.y) < VISIT_RADIUS;
      if (inside) near[poi.id] = near[poi.id] ? [near[poi.id][0], m] : [m, m];
      else if (near[poi.id]) {
        if (near[poi.id][1] - near[poi.id][0] >= MIN_VISIT) visits.push({ poiId: poi.id, name: poi.name, from: near[poi.id][0], to: near[poi.id][1] });
        delete near[poi.id];
      }
    });
    ACTIVITY_SCRIPTS.forEach((a) => {
      if (activityIntensity(a, m) > 0.2 && Math.hypot(a.x - p.x, a.y - p.y) < 70) acts[a.id] = (acts[a.id] || 0) + 1;
    });
  }
  Object.entries(near).forEach(([poiId, [a, b]]) => {
    if (b - a >= MIN_VISIT) visits.push({ poiId, name: POIS.find((x) => x.id === poiId).name, from: a, to: b, ongoing: true });
  });

  return {
    path,
    distanceM: Math.round(toMeters(distance)),
    zones: Object.entries(zoneMinutes)
      .map(([zoneId, minutes]) => ({ zoneId, name: zoneById[zoneId].name, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
    visits: visits.sort((a, b) => a.from - b.from),
    activities: Object.entries(acts)
      .filter(([, minutes]) => minutes >= MIN_VISIT)
      .map(([activityId, minutes]) => ({ activityId, type: ACTIVITY_SCRIPTS.find((a) => a.id === activityId).type, minutes })),
    meetings, // doar cele confirmate în Smart Meet
  };
}
