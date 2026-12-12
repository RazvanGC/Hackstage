// Ocuparea zonelor la ora t. Worklet-uri: aceeași funcție calculează
// heatmap-ul pe UI thread (animat lin) și cardurile din UI pe JS thread,
// deci toate straturile pornesc din ACEEAȘI stare simulată (spec. §10).
import { ZONES } from '../data/zones';
import { MODES } from '../data/modes';
import { CURVES, NO_DATA, curveValue } from './scenario';

// Date simple (fără funcții) — se copiază o singură dată în runtime-ul UI.
export const ZONE_SIM = ZONES.map((z, i) => ({
  id: z.id,
  x: z.x,
  y: z.y,
  r: z.r,
  curve: CURVES[z.group],
  scale: z.scale,
  phase: i * 1.73,
  festival: MODES.festival.crowdScale[z.group] ?? MODES.festival.crowdScale.default,
  resort: MODES.resort.crowdScale[z.group] ?? MODES.resort.crowdScale.default,
  noData: NO_DATA.filter((n) => n.zoneId === z.id).map((n) => [n.from, n.to]),
}));

// Ocupare 0..1, sau -1 când nu există date.
export function zoneOccupancy(i, t, mode) {
  'worklet';
  const z = ZONE_SIM[i];
  for (let k = 0; k < z.noData.length; k++) {
    if (t >= z.noData[k][0] && t <= z.noData[k][1]) return -1;
  }
  const base = curveValue(z.curve, t) * z.scale * (mode === 'resort' ? z.resort : z.festival);
  // mică variație deterministă, ca zonele din același grup să nu fie identice
  const wobble = 0.035 * Math.sin(t / 9 + z.phase) + 0.02 * Math.sin(t / 23 + z.phase * 2);
  const v = base + wobble * base;
  return v < 0.02 ? 0.02 : v > 1 ? 1 : v;
}

export function allOccupancies(t, mode) {
  const out = {};
  ZONE_SIM.forEach((z, i) => {
    const occ = zoneOccupancy(i, t, mode);
    const prev = zoneOccupancy(i, Math.max(0, t - 12), mode);
    let trend = 'stable';
    if (occ >= 0 && prev >= 0) {
      if (occ - prev > 0.035) trend = 'up';
      else if (prev - occ > 0.035) trend = 'down';
    }
    out[z.id] = { occ: occ < 0 ? null : occ, trend };
  });
  return out;
}
