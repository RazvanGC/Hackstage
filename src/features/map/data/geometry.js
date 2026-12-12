// Geometria de bază a stațiunii NIBIRU (teren, alei, clădiri, vegetație, decor).
//
// Totul vine din harta OFICIALĂ (data/official/venue.js, generat de
// scripts/build-official-map.mjs): amprentele reale ale clădirilor cu înălțimile lor,
// suprafețele (iarbă, terase, alei, piațete, beton, nisip), copacii și planetele.
// Contextul din afara hărții oficiale (țărmul, plaja, calea ferată) vine din
// OpenStreetMap. Aici doar le dăm forma pe care o așteaptă motorul (culori, id-uri,
// legătura cu POI-urile) și adăugăm decorul (corturi, parcare, logo arenă).
//
// Structură:
//   TERRAIN    – poligoane de sol (mare, plajă, complex, peluze, terase, alei, piațete…)
//   ALLEYS     – (gol) aleile sunt acum poligoane reale în TERRAIN.paths
//   BUILDINGS  – amprente extrudate în 3D: { id, poly, h, color, poiId?, name?, official? }
//   TREES/PALMS – vegetația oficială (copacii plantați pe harta NIBIRU)
//   PLANETS    – planetele din Parcul Planetelor (sfere billboard)
//   DECOR      – elemente plate (cale ferată, corturi, parcare, logo arenă, tiroliană)
import { WORLD } from '../constants';
import {
  OFFICIAL_BUILDINGS,
  OFFICIAL_DOMES,
  OFFICIAL_SPHERES,
  OFFICIAL_SURFACES,
  OFFICIAL_TREES,
  OSM_BEACHES,
  OSM_COAST,
  OSM_RAIL,
  VENUE_OUTLINE,
} from './official/venue';
import { POI_BY_BUILDING } from './pois';
import { BUS_LINES } from './transport';
import { EXTRA_PIECES } from './models';
import { obb, rng } from './shapes';

const byId = Object.fromEntries(OFFICIAL_BUILDINGS.map((b) => [b.id, b]));
const area = (poly) => {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s / 2);
};
const pointIn = (x, y, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

// ---------- TEREN ----------

// Conturul complexului (din suprafețele oficiale). Heatmap-ul e limitat la el + plajă.
export const COMPLEX_OUTLINE = VENUE_OUTLINE;

// Marea: de la țărmul OSM spre est, până dincolo de marginea lumii.
const SEA_EDGE = WORLD.maxX + 600;
const SEA = [...OSM_COAST, [SEA_EDGE, OSM_COAST[OSM_COAST.length - 1][1]], [SEA_EDGE, OSM_COAST[0][1]]];

export const WALKABLE = [COMPLEX_OUTLINE, ...OSM_BEACHES];

const areaOf = (id) => byId[id]?.poly;
const COURT_COLOR = { court_b: 'court', court_p: 'padel', skate: 'rink' };

export const TERRAIN = {
  sea: SEA,
  beach: OSM_BEACHES,
  complex: COMPLEX_OUTLINE,
  lawns: OFFICIAL_SURFACES.grass,
  terraces: OFFICIAL_SURFACES.terrace,
  // piațete + beton (pavaj deschis) și aleile reale (poligoane)
  plazas: [...OFFICIAL_SURFACES.piazza, ...OFFICIAL_SURFACES.concrete],
  paths: OFFICIAL_SURFACES.alley,
  sand: OFFICIAL_SURFACES.sand,
  // Zonele "perimetru" (arena, grădina de bere, Hype Play): podea cu contur roz
  venues: ['nib-155', 'nib-162', 'nib-002'].map((id) => ({ id, poly: areaOf(id) })).filter((v) => v.poly),
  roundabouts: [],
  courts: OFFICIAL_BUILDINGS.filter((b) => b.kind === 'court').map((b) => ({
    poly: b.poly,
    color: COURT_COLOR[b.model] || 'court',
    lines: b.model !== 'skate',
  })),
  track: OFFICIAL_BUILDINGS.filter((b) => b.kind === 'track').map((b) => b.poly),
  camping: areaOf('nib-351'),
  parking: [areaOf('nib-402'), areaOf('nib-403')].filter(Boolean),
  busStation: areaOf('nib-401'),
  // Drumurile pe care apar autobuzele (traseele de apropiere din data/transport.js)
  roads: BUS_LINES.map((l) => ({ points: l.approach, width: 22 })),
  town: null,
};

// Aleile sunt poligoane reale (TERRAIN.paths); lista de polilinii rămâne pentru compatibilitate.
export const ALLEYS = [];

// ---------- CLĂDIRI ----------
// color: cheie din engine/palette.js → roofs. Culoarea urmează categoria din legenda
// hărții oficiale (mâncare, cafea, shopping, beauty, nightlife…), în tonuri pastel
// care se citesc bine pe fundalul de noapte; clădirile tehnice sunt închise la culoare.
const CAT_COLOR = {
  food: 'catFood',
  coffee: 'catCoffee',
  shopping: 'catShop',
  beauty: 'catBeauty',
  nightlife: 'catNight',
  entertainment: 'catFun',
  activities: 'catActive',
  toilets: 'white',
  medical: 'white',
  government: 'catGov',
  entries: 'sand',
  events: 'lilac',
};
function colorOf(b) {
  if (CAT_COLOR[b.cat]) return CAT_COLOR[b.cat];
  if (/tehnic|backstage|depozitare/i.test(b.name || '')) return 'dark';
  if (/top-up/i.test(b.name || '')) return 'catGov';
  if (/ursus beer garden bar/i.test(b.name || '')) return 'catNight';
  return 'catNeutral';
}

// Clădirile care au model 3D dedicat pot fi mai joase/înalte decât amprenta oficială
// (ex. roata panoramică: baza joasă + roata din WHEELS).
const H_OVERRIDE = { 'nib-006': 5 };
const official = OFFICIAL_BUILDINGS.filter((b) => b.kind !== 'area' && b.kind !== 'court' && b.kind !== 'track').map((b) => ({
  id: b.id,
  official: b.id,
  name: b.name,
  poly: b.poly,
  h: H_OVERRIDE[b.id] ?? b.h,
  color: colorOf(b),
  ...(POI_BY_BUILDING[b.id] ? { poiId: POI_BY_BUILDING[b.id] } : {}),
}));

// Piese suplimentare ale obiectivelor (nu sunt clădiri în datele oficiale, dar fac
// parte din scenă): aripile LED și regia arenei, turnul de lumini al Central Stage,
// pavilioanele Hype Play, cupolele roz, umbrelele din grădina de bere, copertinele
// stației de autobuz. Pozițiile sunt calculate în data/models.js (EXTRA_PIECES).

export const BUILDINGS = [...official, ...EXTRA_PIECES];

// ---------- VEGETAȚIE ----------
// Copacii oficiali sunt plantați în rânduri (garduri vii pe aleile principale).
// Coroana: ~4 m (specia 0) / ~3,5 m (specia 1).
export const TREES = OFFICIAL_TREES.map(([x, y, , sp]) => ({ x, y, r: sp ? 7 : 8 }));

// Palmieri decorativi pe plajă (context, nu apar pe harta oficială).
export const PALMS = (() => {
  const rand = rng(31);
  const out = [];
  OSM_BEACHES.forEach((poly) => {
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    for (let i = 0; out.length < 14 && i < 400; i++) {
      const x = Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs));
      const y = Math.min(...ys) + rand() * (Math.max(...ys) - Math.min(...ys));
      if (y > WORLD.minY && y < WORLD.maxY && pointIn(x, y, poly)) out.push({ x, y, r: 12 });
    }
  });
  return out;
})();

// ---------- PLANETE (Parcul Planetelor) ----------
// Sferele oficiale au 3–7 m diametru; le mărim de ~1,7× ca să se citească de la zoom-ul
// "fit" (sunt repere vizuale), culorile sunt cele de pe harta oficială.
function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  const r = c((n >> 16) & 255);
  const g = c((n >> 8) & 255);
  const b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}
const SATURN = OFFICIAL_SPHERES.reduce((best, t, k) => (/^#(d9|c9|e)/i.test(t.color) && (best < 0 || t.r > OFFICIAL_SPHERES[best].r) ? k : best), -1);
export const PLANETS = OFFICIAL_SPHERES.map((s, i) => ({
  x: s.x,
  y: s.y,
  r: Math.max(4, s.r * 1.7),
  colors: [shadeHex(s.color, 1.35), shadeHex(s.color, 0.55)],
  ring: i === SATURN, // cea mai mare sferă bej primește inel (Saturn)
}));
export const DOMES = OFFICIAL_DOMES;

// ---------- DECOR plat ----------
const campingPoly = TERRAIN.camping;
export const DECOR = {
  // Calea ferată Constanța – Mangalia (polilinie OSM, nord → sud)
  railLine: OSM_RAIL,
  arenaLogo: { x: 639, y: 612, r: 30 },
  ferrisWheel: (() => {
    const o = obb(byId['nib-006'].poly);
    return { x: o.x, y: o.y, r: 22 };
  })(),
  // Camping: corturi în rânduri, doar în interiorul zonei oficiale
  tents: (() => {
    if (!campingPoly) return [];
    const out = [];
    const rand = rng(9);
    for (let y = -404; y < -290; y += 26) {
      for (let x = 120; x < 1170; x += 30) {
        const tx = x + (Math.round(y / 26) % 2) * 14;
        if (pointIn(tx + 9, y + 6, campingPoly) && rand() > 0.12) out.push({ x: tx, y, w: 18, h: 11 });
      }
    }
    return out;
  })(),
  // Parcare: rânduri de locuri în parcările oficiale
  parkingRows: (() => {
    const out = [];
    TERRAIN.parking.forEach((poly) => {
      const xs = poly.map((p) => p[0]);
      const ys = poly.map((p) => p[1]);
      for (let y = Math.min(...ys) + 30; y < Math.max(...ys) - 20; y += 44) {
        let x1 = null;
        let x2 = null;
        for (let x = Math.min(...xs); x <= Math.max(...xs); x += 6) {
          if (pointIn(x, y, poly)) {
            if (x1 === null) x1 = x + 12;
            x2 = x - 12;
          }
        }
        if (x1 !== null && x2 - x1 > 40) out.push({ x1, x2, y });
      }
    });
    return out;
  })(),
  // Tiroliana: între Lidl Tower #2 (nib-005) și Lidl Tower #1 (nib-003)
  zipline: [[401.7, 334.7], [543.9, 454.8]],
  // Etichete pictate pe sol (în afara complexului). Unghiurile verticale sunt +90°, ca textul
  // să se citească în vederea implicită (rotită ~78°, cu marea sus).
  groundLabels: [
    { text: 'CAMPING', x: 640, y: -334, size: 30 },
    { text: 'STAȚIE AUTOBUZ', x: -188, y: -60, size: 18 },
    { text: 'PARCARE 1', x: -390, y: -360, size: 22 },
    { text: '↓ GARA COSTINEȘTI (~1 km)', x: -40, y: 1060, size: 16 },
    { text: 'CALEA FERATĂ CONSTANȚA – MANGALIA', x: -26, y: 560, size: 16, angle: Math.PI / 2 + 0.06 },
    { text: '↓ COSTINEȘTI', x: 560, y: 960, size: 26 },
    { text: 'PLAJA COSTINEȘTI', x: 1470, y: 760, size: 16, angle: 1.78 },
    { text: 'MAREA NEAGRĂ', x: 1640, y: 520, size: 34, angle: Math.PI / 2 },
  ],
};

// Verificare rapidă la import (doar în dezvoltare): fiecare clădire are amprentă validă.
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  const bad = BUILDINGS.filter((b) => !b.poly || b.poly.length < 3 || area(b.poly) < 0.5);
  if (bad.length) console.warn('[map] clădiri fără amprentă validă:', bad.map((b) => b.id).join(', '));
}

