#!/usr/bin/env node
/**
 * Verifică integritatea datelor hărții (rulează în ~1 s, fără simulator).
 *   npm run check:map
 *
 * Ce verifică:
 *  - id-uri unice (POI-uri, zone, clădiri)
 *  - fiecare POI are categorie și zonă valide și stă în interiorul lumii
 *  - graful pietonal e conex și orice POI e accesibil pe rută
 *  - curbele scenariului au câte o valoare pentru fiecare moment cheie
 *  - itinerariile prietenilor folosesc noduri existente
 *  - snapshot-ul se poate construi la orice oră, fără valori NaN
 *  - PRECIZIA față de harta oficială: fiecare POI legat (`official`) stă exact pe
 *    standul / clădirea oficială (eroarea maximă e afișată)
 *  - nicio muchie a grafului nu traversează o clădire și niciun nod nu e într-o clădire
 *  - amprentele extrudate sunt convexe (cerința motorului 3D)
 *  - referințele între module: zonele scenelor, transport, Live Pulse, scenariu, Home (appAreas)
 *
 * Importă direct modulele din src/ (logică pură, fără React Native).
 */
import { registerHooks } from 'node:module';

// Metro rezolvă importurile fără extensie; Node nu. Adăugăm ".js" la nevoie.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (err) {
      if (specifier.startsWith('.') && !specifier.endsWith('.js')) return next(`${specifier}.js`, context);
      throw err;
    }
  },
});

const src = new URL('../src/features/map/', import.meta.url);
const load = (p) => import(new URL(p, src).href);

const { WORLD } = await load('constants.js');
const { POIS } = await load('data/pois.js');
const { ZONES } = await load('data/zones.js');
const { CATEGORIES } = await load('data/categories.js');
const { BUILDINGS } = await load('data/geometry.js');
const { NODES, EDGES } = await load('data/walkGraph.js');
const { FRIENDS, ME } = await load('data/friends.js');
const { CURVES, KEY_TIMES } = await load('sim/scenario.js');
const { findRoute, nodePosition } = await load('logic/routing.js');
const { buildSnapshot } = await load('sim/simulation.js');
const { buildRecommendations } = await load('logic/recommendations.js');
const { OFFICIAL_BUILDINGS, OFFICIAL_STANDS } = await load('data/official/venue.js');
const { STAGE_ZONES } = await load('data/stageZones.js');
const { BUS_STOPS, STATION } = await load('data/transport.js');
const { ACTIVITY_SCRIPTS } = await load('sim/livePulse.js');
const { EVENTS } = await load('sim/scenario.js');
const { selectionForArea } = await load('integration/appAreas.js');

const errors = [];
const fail = (msg) => errors.push(msg);

function unique(list, label) {
  const seen = new Set();
  list.forEach((x) => (seen.has(x.id) ? fail(`${label}: id duplicat "${x.id}"`) : seen.add(x.id)));
}
unique(POIS, 'POI');
unique(ZONES, 'Zonă');
unique(BUILDINGS, 'Clădire');

const zoneIds = new Set(ZONES.map((z) => z.id));
const poiIds = new Set(POIS.map((p) => p.id));
const inWorld = (x, y) => x >= WORLD.minX && x <= WORLD.maxX && y >= WORLD.minY && y <= WORLD.maxY;

POIS.forEach((p) => {
  if (!CATEGORIES[p.category]) fail(`POI ${p.id}: categorie necunoscută "${p.category}"`);
  if (!zoneIds.has(p.zoneId)) fail(`POI ${p.id}: zonă necunoscută "${p.zoneId}"`);
  if (!inWorld(p.x, p.y)) fail(`POI ${p.id}: în afara lumii (${p.x}, ${p.y})`);
  if (![0, 1, 2].includes(p.lod)) fail(`POI ${p.id}: lod invalid ${p.lod}`);
});
BUILDINGS.forEach((b) => {
  if (b.poiId && !poiIds.has(b.poiId)) fail(`Clădirea ${b.id}: poiId necunoscut "${b.poiId}"`);
  if (b.poly.length < 3) fail(`Clădirea ${b.id}: poligon cu mai puțin de 3 puncte`);
});
ZONES.forEach((z) => {
  const c = CURVES[z.group];
  if (!c) fail(`Zona ${z.id}: grup de scenariu necunoscut "${z.group}"`);
  else if (c.length !== KEY_TIMES.length) fail(`Curba ${z.group}: ${c.length} valori, trebuie ${KEY_TIMES.length}`);
});

// Graf conex
const adj = Object.fromEntries(Object.keys(NODES).map((n) => [n, []]));
EDGES.forEach(([a, b]) => {
  if (!adj[a] || !adj[b]) return fail(`Muchie cu nod inexistent: ${a} – ${b}`);
  adj[a].push(b);
  adj[b].push(a);
});
const start = Object.keys(NODES)[0];
const seen = new Set([start]);
const stack = [start];
while (stack.length) adj[stack.pop()].forEach((n) => !seen.has(n) && (seen.add(n), stack.push(n)));
Object.keys(NODES).forEach((n) => !seen.has(n) && fail(`Nod izolat în graf: ${n}`));

// Rute către toate POI-urile din complex
const me = nodePosition(ME.node);
POIS.filter((p) => p.x > 0 && !p.details?.restricted).forEach((p) => {
  const r = findRoute(me, p, 'fast', {});
  if (!r) fail(`Nu există rută spre ${p.id}`);
  else if (!Number.isFinite(r.minutes)) fail(`Rută spre ${p.id}: timp invalid`);
});

FRIENDS.forEach((f) => f.itinerary.forEach(([, n]) => !NODES[n] && fail(`Prietenul ${f.id}: nod necunoscut "${n}"`)));

// Snapshot la fiecare 10 minute, ambele moduri
for (const mode of ['festival', 'resort']) {
  for (let t = 0; t <= 480; t += 10) {
    const s = buildSnapshot(t, mode, []);
    Object.entries(s.zones).forEach(([id, z]) => {
      if (z.occ != null && !(z.occ >= 0 && z.occ <= 1)) fail(`t=${t} ${mode}: ocupare invalidă la ${id}: ${z.occ}`);
    });
    Object.entries(s.pois).forEach(([id, p]) => {
      if (p.queue && !Number.isFinite(p.queue.wait)) fail(`t=${t}: coadă invalidă la ${id}`);
    });
    s.friends.forEach((f) => f.sharing && !Number.isFinite(f.x) && fail(`t=${t}: poziție invalidă pentru ${f.id}`));
    buildRecommendations(s);
  }
}

// ---------- Precizia față de harta oficială ----------
const STAND = Object.fromEntries(OFFICIAL_STANDS.map((x) => [x.id, x]));
const OBLD = Object.fromEntries(OFFICIAL_BUILDINGS.map((b) => [b.id, b]));
function centroid(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const k = x1 * y2 - x2 * y1;
    a += k;
    cx += (x1 + x2) * k;
    cy += (y1 + y2) * k;
  }
  return [cx / (3 * a), cy / (3 * a)];
}
const pointIn = (x, y, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// POI-uri cu poziție aleasă intenționat în interiorul zonei oficiale (marginea dinspre alee)
const OFFSET_OK = { bus: 'nib-401', parking: 'nib-402' };
let maxErr = 0;
let linked = 0;
POIS.filter((p) => p.official).forEach((p) => {
  const ref = STAND[p.official] ? [STAND[p.official].x, STAND[p.official].y] : OBLD[p.official] ? centroid(OBLD[p.official].poly) : null;
  if (!ref) return fail(`POI ${p.id}: referință oficială inexistentă "${p.official}"`);
  if (OFFSET_OK[p.id]) {
    if (!pointIn(p.x, p.y, OBLD[OFFSET_OK[p.id]].poly)) fail(`POI ${p.id}: în afara zonei oficiale ${OFFSET_OK[p.id]}`);
    return;
  }
  linked++;
  const err = Math.hypot(p.x - ref[0], p.y - ref[1]);
  maxErr = Math.max(maxErr, err);
  if (err > 0.5) fail(`POI ${p.id}: la ${err.toFixed(1)} u de poziția oficială`);
});
const linkedStands = new Set(POIS.map((p) => p.official));
const missingStands = OFFICIAL_STANDS.filter((x) => x.type === 'private' && !linkedStands.has(x.id));

// ---------- Graful nu traversează clădiri ----------
const SOLID_KINDS = new Set(['solid', 'stage', 'wheel', 'court', 'track']);
const solids = [
  ...OFFICIAL_BUILDINGS.filter((b) => SOLID_KINDS.has(b.kind)).map((b) => ({ id: b.id, poly: b.poly })),
  ...BUILDINGS.filter((b) => !b.official && !b.id.startsWith('beer-umbrella')).map((b) => ({ id: b.id, poly: b.poly })),
];
const solidAt = (x, y) => solids.find((b) => pointIn(x, y, b.poly));
Object.entries(NODES).forEach(([id, [x, y]]) => {
  const b = solidAt(x, y);
  if (b) fail(`Nodul ${id} e în clădirea ${b.id}`);
});
EDGES.forEach(([a, b]) => {
  if (!NODES[a] || !NODES[b]) return;
  const [x1, y1] = NODES[a];
  const [x2, y2] = NODES[b];
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 1.5);
  for (let i = 1; i < n; i++) {
    const hit = solidAt(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n);
    if (hit) return fail(`Muchia ${a} – ${b} traversează clădirea ${hit.id}`);
  }
});

// ---------- Amprente convexe (motorul 3D desenează doar poligoane convexe) ----------
const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
BUILDINGS.forEach((b) => {
  let sign = 0;
  for (let i = 0; i < b.poly.length; i++) {
    const c = cross(b.poly[i], b.poly[(i + 1) % b.poly.length], b.poly[(i + 2) % b.poly.length]);
    if (Math.abs(c) < 1e-6) continue;
    if (sign && Math.sign(c) !== sign) return fail(`Clădirea ${b.id}: amprentă concavă`);
    sign = Math.sign(c);
  }
});

// ---------- Referințe între module ----------
STAGE_ZONES.forEach((z) => {
  if (!NODES[z.node]) return fail(`Zona scenei ${z.id}: nod necunoscut "${z.node}"`);
  if (!pointIn(NODES[z.node][0], NODES[z.node][1], z.poly)) fail(`Zona scenei ${z.id}: nodul ${z.node} nu e în poligon`);
});
BUS_STOPS.forEach((b) => {
  if (!NODES[b.node]) fail(`Stația ${b.id}: nod necunoscut "${b.node}"`);
  if (!poiIds.has(b.poiId)) fail(`Stația ${b.id}: POI necunoscut "${b.poiId}"`);
});
if (!NODES[STATION.node]) fail(`Gara: nod necunoscut "${STATION.node}"`);
if (!NODES[ME.node]) fail(`ME: nod necunoscut "${ME.node}"`);
ME.itinerary.forEach(([, n]) => !NODES[n] && fail(`ME: nod necunoscut "${n}"`));
ACTIVITY_SCRIPTS.forEach((a) => a.poiId && !poiIds.has(a.poiId) && fail(`Live Pulse ${a.id}: POI necunoscut "${a.poiId}"`));
const edgeIds = new Set(EDGES.map((e) => e[2]?.id).filter(Boolean));
EVENTS.forEach((e) => {
  if (e.poiId && !poiIds.has(e.poiId)) fail(`Eveniment ${e.id}: POI necunoscut "${e.poiId}"`);
  if (e.zoneId && !zoneIds.has(e.zoneId)) fail(`Eveniment ${e.id}: zonă necunoscută "${e.zoneId}"`);
  if (e.edgeId && !edgeIds.has(e.edgeId)) fail(`Eveniment ${e.id}: muchie necunoscută "${e.edgeId}"`);
});
const HOME_AREAS = ['promenada', 'beraria', 'arena', 'parc', 'planete', 'thefool', 'hype', 'gate', 'kfc', 'tacobell', 'burgerfactory', 'trevi', 'baneasa', 'splendid', 'cartofisserie'];
HOME_AREAS.forEach((a) => {
  const sel = selectionForArea(a);
  if (!sel) return fail(`Home: zona "${a}" nu are corespondent pe hartă`);
  if (sel.type === 'poi' && !poiIds.has(sel.id)) fail(`Home: "${a}" → POI necunoscut "${sel.id}"`);
  if (sel.type === 'zone' && !zoneIds.has(sel.id)) fail(`Home: "${a}" → zonă necunoscută "${sel.id}"`);
});
// Journey („Seara ta”): fiecare pereche de locuri ale aplicației are rută pe graful pietonal
const { mapPointForArea } = await load('integration/journeyBridge.js');
HOME_AREAS.forEach((a) => {
  const from = mapPointForArea(a);
  if (!from) return fail(`Journey: "${a}" nu are punct pe hartă`);
  HOME_AREAS.forEach((b) => {
    if (a >= b) return;
    const to = mapPointForArea(b);
    if (to && !findRoute(from, to, 'fast')) fail(`Journey: fără rută ${a} → ${b}`);
  });
});

if (errors.length) {
  console.error(`✗ ${errors.length} probleme în datele hărții:\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}
console.log(
  `✓ Date hartă OK — ${POIS.length} POI-uri, ${ZONES.length} zone, ${BUILDINGS.length} clădiri, ` +
    `${Object.keys(NODES).length} noduri / ${EDGES.length} muchii, ${FRIENDS.length} prieteni, 98 snapshot-uri verificate\n` +
    `  precizie: ${linked} POI-uri pe poziția oficială, eroare maximă ${maxErr.toFixed(2)} u (${(maxErr * 0.5).toFixed(2)} m); ` +
    `standuri oficiale fără POI: ${missingStands.length ? missingStands.map((x) => x.id).join(', ') : 'niciunul'}`
);
