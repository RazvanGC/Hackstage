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

if (errors.length) {
  console.error(`✗ ${errors.length} probleme în datele hărții:\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}
console.log(
  `✓ Date hartă OK — ${POIS.length} POI-uri, ${ZONES.length} zone, ${BUILDINGS.length} clădiri, ` +
    `${Object.keys(NODES).length} noduri / ${EDGES.length} muchii, ${FRIENDS.length} prieteni, 98 snapshot-uri verificate`
);
