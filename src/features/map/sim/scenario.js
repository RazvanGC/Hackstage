// Scenariul demonstrativ (spec. §10). Toate valorile sunt FICTIVE.
//
// Timpul e în minute de la 18:00 (0 = 18:00, 480 = 02:00).
// Curbele grupurilor arena/promenade/food/wc/dj/access sunt exact cele din
// Figura 6 a specificației; celelalte sunt completări coerente cu povestea:
//   18:00 deschidere · 19:30 Promenada devine populară · 21:00 concertul principal
//   22:30 se termină concertul (fluxul se mută pe alei, la mâncare și toalete)
//   00:00 petrecere pe Promenadă · 02:00 vizitatorii pleacă

export const KEY_TIMES = [0, 90, 180, 270, 360, 480];

export const STORY = [
  { t: 0, title: 'Deschiderea stațiunii', short: 'Deschidere' },
  { t: 90, title: 'Promenada devine populară', short: 'Promenada' },
  { t: 180, title: 'Începe concertul principal', short: 'Concert' },
  { t: 270, title: 'Se termină concertul', short: 'Final concert' },
  { t: 360, title: 'Începe o petrecere pe Promenadă', short: 'Petrecere' },
  { t: 480, title: 'Vizitatorii încep să plece', short: 'Plecare' },
];

export const CURVES = {
  arena: [0.15, 0.3, 0.96, 0.62, 0.4, 0.15],
  promenade: [0.3, 0.65, 0.45, 0.9, 0.95, 0.3],
  food: [0.2, 0.58, 0.38, 0.95, 0.5, 0.2],
  wc: [0.12, 0.25, 0.3, 0.88, 0.45, 0.25],
  dj: [0.1, 0.48, 0.45, 0.6, 0.9, 0.2],
  access: [0.4, 0.3, 0.2, 0.78, 0.3, 0.88],
  // completări
  stage: [0.1, 0.55, 0.35, 0.5, 0.86, 0.25],
  show: [0.05, 0.42, 0.72, 0.35, 0.2, 0.02],
  fun: [0.3, 0.6, 0.3, 0.45, 0.25, 0.05],
  shop: [0.25, 0.55, 0.25, 0.58, 0.3, 0.1],
  quiet: [0.1, 0.18, 0.12, 0.24, 0.16, 0.08],
  beach: [0.25, 0.35, 0.15, 0.3, 0.55, 0.4],
  // aleile se umplu la tranziții (după concert), nu la vârful concertului
  flow: [0.15, 0.4, 0.25, 0.92, 0.55, 0.6],
};

// Ferestre fără date (senzor indisponibil) → zona apare gri (spec. §05).
export const NO_DATA = [{ zoneId: 'z-beach', from: 420, to: 480 }];

// Evenimente discrete ale scenariului.
export const EVENTS = [
  { id: 'wc-cleaning', poiId: 'wc-north', from: 282, to: 312, status: 'cleaning', note: 'Igienizare programată' },
  { id: 'wc-closed', poiId: 'wc-arena', from: 400, to: 480, status: 'closed', note: 'Închis după program' },
  { id: 'food-rush', zoneId: 'z-food', from: 270, to: 310, queueBoost: 1.5, note: 'Val de oameni după concert' },
  { id: 'meet', friends: ['andrei', 'ioana'], at: 330, poiId: 'piateta', note: 'Andrei și Ioana se întâlnesc la Piațeta NIBIRU' },
  // Închidere temporară (dirijarea fluxului după concert) — rutarea o ocolește.
  { id: 'alley-closed', edgeId: 'alley-j-south', from: 262, to: 300, note: 'Aleea Tirolianei (sud) închisă temporar — dirijarea fluxului' },
];

// Interpolare cosinus între punctele cheie: netedă, fără depășiri (nu "pulsează").
export function curveValue(values, t) {
  'worklet';
  if (t <= KEY_TIMES[0]) return values[0];
  for (let i = 0; i < KEY_TIMES.length - 1; i++) {
    const t0 = KEY_TIMES[i];
    const t1 = KEY_TIMES[i + 1];
    if (t <= t1) {
      const k = (1 - Math.cos(((t - t0) / (t1 - t0)) * Math.PI)) / 2;
      return values[i] + (values[i + 1] - values[i]) * k;
    }
  }
  return values[values.length - 1];
}

export function storyAt(t) {
  let current = STORY[0];
  for (const s of STORY) if (t >= s.t) current = s;
  return current;
}

export function formatClock(t) {
  const total = Math.round(18 * 60 + t) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
