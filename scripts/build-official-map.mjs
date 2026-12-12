#!/usr/bin/env node
// Generează src/features/map/data/official/venue.js din datele oficiale NIBIRU.
//
//   node scripts/build-official-map.mjs      (sau: npm run build:official-map)
//
// Intrare (scripts/official-data/, exportate din harta oficială nibiru.net/harta):
//   features.json      – GeoJSON: clădiri (nib-xxx), suprafețe (iarbă, alei, terase…), obiecte 3D
//   entities.json      – standurile / locațiile cu coordonate GPS (API-ul hărții oficiale)
//   building-meta.json – nib-xxx → slug, nume afișat, categorie (din legenda hărții oficiale)
//   osm-context.json   – context din afara hărții oficiale: țărmul, plaja și calea ferată
//                        (© OpenStreetMap contributors, ODbL)
// Ieșire: un modul JS cu toate straturile deja proiectate în coordonatele hărții
// (vezi data/official/projection.js). Fișierul generat se comite; nu se editează de mână.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toWorld } from '../src/features/map/data/official/projection.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'scripts/official-data');
const outFile = path.join(root, 'src/features/map/data/official/venue.js');
const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));

const features = read('features.json');
const entities = read('entities.json');
const meta = read('building-meta.json');
const osm = read('osm-context.json');

// ---------- utilitare geometrice ----------
const r1 = (v) => Math.round(v * 10) / 10;
const P = ([lng, lat]) => {
  const p = toWorld(lng, lat);
  return [r1(p.x), r1(p.y)];
};
function ring(coords) {
  const pts = coords.map(P);
  const a = pts[0];
  const b = pts[pts.length - 1];
  if (a[0] === b[0] && a[1] === b[1]) pts.pop(); // inelele GeoJSON se închid explicit
  return pts;
}
function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}
// Douglas–Peucker pe inel închis (suprafețele oficiale au un vârf la ~5 m pe curbe drepte)
function simplify(poly, tol) {
  if (poly.length < 5) return poly;
  const sq = (p, a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L));
    const x = a[0] + t * dx - p[0];
    const y = a[1] + t * dy - p[1];
    return x * x + y * y;
  };
  const dp = (pts) => {
    let max = 0;
    let idx = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = sq(pts[i], pts[0], pts[pts.length - 1]);
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (max <= tol * tol) return [pts[0], pts[pts.length - 1]];
    const left = dp(pts.slice(0, idx + 1));
    return [...left.slice(0, -1), ...dp(pts.slice(idx))];
  };
  const out = dp([...poly, poly[0]]);
  out.pop();
  return out.length >= 3 ? out : poly;
}
function hull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
const centroid = (poly) => [r1(poly.reduce((s, p) => s + p[0], 0) / poly.length), r1(poly.reduce((s, p) => s + p[1], 0) / poly.length)];

// Fereastra de context din jurul complexului (u). Ce e complet în afara ei (ex. capetele
// căii ferate, drumurile spre DN39) nu ajunge pe hartă.
const CONTEXT = { minX: -760, minY: -900, maxX: 1500, maxY: 1300 };
const inContext = (poly) => poly.some(([x, y]) => x >= CONTEXT.minX && x <= CONTEXT.maxX && y >= CONTEXT.minY && y <= CONTEXT.maxY);

// ---------- clădiri ----------
// kind – cum se desenează clădirea:
//   area  – perimetru / zonă dedicată (arena, grădina de bere, Hype Play, camping, parcări): pe sol
//   court – teren de sport / skate (pe sol, cu marcaje)    track – pista mașinuțelor (pe sol)
//   wheel – roata panoramică (bază + model)   stage – scenă (model dedicat)   gate – poartă de acces
//   solid – volum extrudat (standuri, baruri, pavilioane)
// Motorul 3D cere amprente CONVEXE: amprentele volumelor trec prin învelitoarea convexă
// (19 standuri au o nișă de ~1 m; cercurile Fly Tower / Enterprise au mici concavități din
// rotunjire); `area` păstrează forma reală.
const AREA_MODELS = new Set(['perimeter', 'dedicat']);
const COURT_MODELS = new Set(['court_b', 'court_p', 'skate']);
function kindOf(p, name, poly) {
  if (AREA_MODELS.has(p.model) || Math.abs(area(poly)) > 8000) return 'area';
  if (COURT_MODELS.has(p.model)) return 'court';
  if (p.model === 'track') return 'track';
  if (p.model === 'wheel') return 'wheel';
  if (p.model === 'stage') return 'stage';
  if (/^poarta/i.test(name || '')) return 'gate';
  return 'solid';
}
const buildings = features
  .filter((f) => f.properties.kind === 'building')
  .map((f) => {
    const p = f.properties;
    let poly = ring(f.geometry.coordinates[0]);
    if (area(poly) < 0) poly = poly.reverse();
    const name = meta.name[p.id] || p.name || null;
    const kind = kindOf(p, name, poly);
    if (kind !== 'area') poly = hull(poly); // convex + fără vârfuri coliniare (rotunjirea la 0,1 u)
    return {
      id: p.id,
      kind,
      name,
      slug: meta.slug[p.id] || null,
      cat: meta.category[p.id] || null,
      cls: p.class || null,
      model: p.model || null,
      h: r1((p.height_m || 3.2) * 2), // metri → unități
      poly,
    };
  })
  .filter((b) => inContext(b.poly));

// ---------- suprafețe ----------
const SURFACE_KEY = { iarbă: 'grass', terasă: 'terrace', alee: 'alley', piațetă: 'piazza', beton: 'concrete', nisip: 'sand', sine: 'rail' };
const surfaces = Object.fromEntries(Object.values(SURFACE_KEY).map((k) => [k, []]));
for (const f of features.filter((x) => x.properties.kind === 'surface')) {
  const key = SURFACE_KEY[f.properties.type];
  if (!key) continue;
  let poly = simplify(ring(f.geometry.coordinates[0]), 0.6);
  if (area(poly) < 0) poly = poly.reverse();
  if (Math.abs(area(poly)) < 4 || !inContext(poly)) continue;
  surfaces[key].push(poly);
}

// ---------- obiecte 3D (copaci, planete, cupole) ----------
const props = features.filter((f) => f.properties.kind === 'prop3d');
const trees = props
  .filter((f) => f.properties.type === 'tree' || f.properties.type === 'tree2')
  .map((f) => {
    const [x, y] = P(f.geometry.coordinates);
    return [x, y, r1((f.properties.height_m || 2) * 2), f.properties.type === 'tree2' ? 1 : 0];
  });
const spheres = props
  .filter((f) => f.properties.type === 'sphere')
  .map((f) => {
    const [x, y] = P(f.geometry.coordinates);
    return { x, y, r: r1((f.properties.height_m || 3) * 2 * 0.5), color: f.properties.color || '#cccccc' };
  });
const domes = props
  .filter((f) => f.properties.type === 'dome')
  .map((f) => {
    const [x, y] = P(f.geometry.coordinates);
    return { x, y, r: r1((f.properties.height_m || 4) * 2 * 0.5), color: f.properties.color || '#ffffff' };
  });

// ---------- context OSM: țărm, plajă, cale ferată ----------
// Țărmul vine în două segmente care se ating; le unim și păstrăm doar porțiunea din fereastră.
const OSM_WINDOW = { minY: -1100, maxY: 1700 };
function clipY(line) {
  const out = [];
  for (let i = 0; i < line.length; i++) {
    const inside = (p) => p && p[1] >= OSM_WINDOW.minY && p[1] <= OSM_WINDOW.maxY;
    if (inside(line[i]) || inside(line[i - 1]) || inside(line[i + 1])) out.push(line[i]);
  }
  return out;
}
function joinLines(lines) {
  const ls = lines.map((l) => l.map(P));
  let res = ls.shift();
  while (ls.length) {
    const i = ls.findIndex((l) => J0(l[0]) === J0(res[res.length - 1]) || J0(l[l.length - 1]) === J0(res[0]));
    if (i < 0) break;
    const [l] = ls.splice(i, 1);
    res = J0(l[0]) === J0(res[res.length - 1]) ? [...res, ...l.slice(1)] : [...l, ...res.slice(1)];
  }
  return res;
}
const J0 = (p) => p.join(',');
// orientat de la nord la sud (y crescător)
let coast = clipY(joinLines(osm.coastline));
if (coast[0][1] > coast[coast.length - 1][1]) coast = coast.reverse();
coast = simplify([...coast], 1.2);
const beach = osm.beach.map((l) => simplify(ring(l), 1)).map((poly) => (area(poly) < 0 ? poly.reverse() : poly));
let rail = clipY(osm.rail[0].map(P));
if (rail[0][1] > rail[rail.length - 1][1]) rail = rail.reverse();

// ---------- conturul complexului ----------
// Învelitoarea convexă a suprafețelor din complex (fără drumurile de acces, parcări și camping),
// folosită ca sol al complexului și ca limită pentru heatmap.
const core = (p) => p[0] > 20 && p[0] < 1140 && p[1] > 40 && p[1] < 820;
const corePts = [];
for (const k of ['grass', 'terrace', 'alley', 'piazza', 'concrete', 'sand']) {
  for (const poly of surfaces[k]) {
    const c = centroid(poly);
    if (core(c)) corePts.push(...poly.filter(core));
  }
}
const outline = simplify(hull(corePts), 1.5);

// ---------- standuri (API-ul hărții oficiale) ----------
const xs = outline.map((p) => p[0]);
const ys = outline.map((p) => p[1]);
const box = { minX: Math.min(...xs) - 80, maxX: Math.max(...xs) + 80, minY: Math.min(...ys) - 80, maxY: Math.max(...ys) + 80 };
const stands = entities
  .filter((e) => !e.is_dummy)
  .map((e) => {
    const [x, y] = P([e.lng, e.lat]);
    return { id: e.public_id, name: e.name.trim(), cat: e.category, type: e.type, x, y };
  })
  .filter((s) => s.x >= box.minX && s.x <= box.maxX && s.y >= box.minY && s.y <= box.maxY);

// ---------- scriere ----------
const all = [...buildings.flatMap((b) => b.poly), ...Object.values(surfaces).flat(2)];
const bounds = {
  minX: Math.max(CONTEXT.minX, Math.floor(Math.min(...all.map((p) => p[0])))),
  minY: Math.max(CONTEXT.minY, Math.floor(Math.min(...all.map((p) => p[1])))),
  maxX: Math.min(CONTEXT.maxX, Math.ceil(Math.max(...all.map((p) => p[0])))),
  maxY: Math.min(CONTEXT.maxY, Math.ceil(Math.max(...all.map((p) => p[1])))),
};
const J = (v) => JSON.stringify(v);
const lines = [
  '// GENERAT de scripts/build-official-map.mjs din harta oficială NIBIRU — NU edita de mână.',
  '// Coordonate în unități de lume (1 u = 0,5 m), proiectate cu data/official/projection.js.',
  '// Rulează `npm run build:official-map` după ce actualizezi scripts/official-data/.',
  '',
  '// Clădiri: { id (nib-xxx), kind, name, slug, cat (categoria oficială), cls (P/P+1/P+2), model, h, poly }',
  `export const OFFICIAL_BUILDINGS = [\n${buildings.map((b) => '  ' + J(b)).join(',\n')},\n];`,
  '',
  '// Suprafețe la sol, pe tipuri (poligoane).',
  'export const OFFICIAL_SURFACES = {',
  ...Object.entries(surfaces).map(([k, v]) => `  ${k}: ${J(v)},`),
  '};',
  '',
  '// Copaci: [x, y, înălțime (u), specie 0/1]',
  `export const OFFICIAL_TREES = ${J(trees)};`,
  '',
  '// Planetele din Parcul Planetelor (sfere) și cupole.',
  `export const OFFICIAL_SPHERES = ${J(spheres)};`,
  `export const OFFICIAL_DOMES = ${J(domes)};`,
  '',
  '// Standuri și locații cu poziția GPS reală: { id (public_id), name, cat, type, x, y }',
  `export const OFFICIAL_STANDS = [\n${stands.map((s) => '  ' + J(s)).join(',\n')},\n];`,
  '',
  '// Context OpenStreetMap (© OpenStreetMap contributors, ODbL): țărmul (polilinie N→S),',
  '// plajele (poligoane) și calea ferată Constanța–Mangalia (polilinie N→S).',
  `export const OSM_COAST = ${J(coast)};`,
  `export const OSM_BEACHES = ${J(beach)};`,
  `export const OSM_RAIL = ${J(rail)};`,
  '',
  '// Conturul complexului (învelitoarea convexă a suprafețelor) și limitele tuturor datelor.',
  `export const VENUE_OUTLINE = ${J(outline)};`,
  `export const OFFICIAL_BOUNDS = ${J(bounds)};`,
  '',
];
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, lines.join('\n'));
console.log(
  `✓ ${path.relative(root, outFile)}: ${buildings.length} clădiri, ` +
    Object.entries(surfaces).map(([k, v]) => `${v.length} ${k}`).join(', ') +
    `, ${trees.length} copaci, ${spheres.length} planete, ${stands.length} standuri; contur ${outline.length} vârfuri; limite ${J(bounds)}`
);
