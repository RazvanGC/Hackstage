// Praguri și etichete pentru densitate și timp de așteptare (spec. §05, §06).
// Pragurile sunt propuse și configurabile — modifică-le aici.
import { crowdColors } from '../../../theme';

export const CROWD_LEVELS = [
  { id: 'free', max: 0.35, short: 'Liber', label: 'Liber', color: crowdColors.free },
  { id: 'moderate', max: 0.55, short: 'Moderat', label: 'Activitate moderată', color: crowdColors.moderate },
  { id: 'busy', max: 0.72, short: 'Aglomerat', label: 'Aglomerat', color: crowdColors.busy },
  { id: 'veryBusy', max: 0.88, short: 'Foarte', label: 'Foarte aglomerat', color: crowdColors.veryBusy },
  { id: 'extreme', max: Infinity, short: 'Extrem', label: 'Densitate foarte ridicată', color: crowdColors.extreme },
];

export const UNKNOWN_LEVEL = { id: 'unknown', short: 'Fără date', label: 'Date indisponibile', color: crowdColors.unknown };

export function crowdLevel(occ) {
  if (occ == null) return UNKNOWN_LEVEL;
  return CROWD_LEVELS.find((l) => occ <= l.max);
}

export const WAIT_LEVELS = [
  { id: 'low', max: 5, label: 'Redus', color: crowdColors.free },
  { id: 'moderate', max: 10, label: 'Moderat', color: crowdColors.moderate },
  { id: 'long', max: 20, label: 'Lung', color: crowdColors.busy },
  { id: 'veryLong', max: Infinity, label: 'Foarte ridicat', color: crowdColors.veryBusy },
];

export function waitLevel(minutes) {
  if (minutes == null) return UNKNOWN_LEVEL;
  return WAIT_LEVELS.find((l) => minutes <= l.max);
}

export const TREND_LABEL = { up: 'în creștere', down: 'în scădere', stable: 'stabil' };

// Culoarea heatmap-ului pentru o ocupare (interpolată), folosită în worklet.
const HEAT_STOPS = [
  [0, [61, 220, 151]],
  [0.45, [245, 213, 71]],
  [0.65, [255, 159, 67]],
  [0.82, [255, 90, 95]],
  [1, [215, 38, 61]],
];

export function heatRGB(occ) {
  'worklet';
  for (let i = 0; i < HEAT_STOPS.length - 1; i++) {
    const [t0, c0] = HEAT_STOPS[i];
    const [t1, c1] = HEAT_STOPS[i + 1];
    if (occ <= t1) {
      const k = (occ - t0) / (t1 - t0);
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
    }
  }
  return HEAT_STOPS[HEAT_STOPS.length - 1][1];
}
