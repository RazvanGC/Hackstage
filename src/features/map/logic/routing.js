// Smart Routing (spec. §08 și 2.0 §9): Dijkstra pe graful pietonal propriu.
//
// Fiecare segment are: lungime (din coordonate), aglomerație (zona nodurilor),
// viteză estimată, accesibilitate (sand/steps), direcție (oneway), restricții de
// acces (restricted), stare operațională (închideri din scenariu) și un cost
// dinamic calculat la fiecare rutare.
//
// Moduri:
//   fast       – timpul estimat (viteza scade în zonele aglomerate)
//   avoid      – cel mai puțin aglomerat (penalizare puternică peste 60%)
//   shortest   – distanța minimă
//   accessible – fără nisip / trepte (dacă infrastructura e confirmată)
//
// Siguranță: segmentele cu densitate periculoasă (≥ DANGER) sunt evitate în
// toate modurile; dacă nu există alternativă, ruta e marcată cu avertisment.
import { EDGES, LANDMARKS, NODES } from '../data/walkGraph';
import { WALK_SPEED_MPS, METERS_PER_UNIT } from '../constants';
import { dist, zoneAt } from './geo';
import { POIS } from '../data/pois';

export const DANGER = 0.93;

const nodeIds = Object.keys(NODES);
const P = Object.fromEntries(nodeIds.map((id) => [id, { x: NODES[id][0], y: NODES[id][1] }]));
const NODE_ZONE = Object.fromEntries(nodeIds.map((id) => [id, zoneAt(P[id].x, P[id].y)?.id ?? null]));

const ADJ = Object.fromEntries(nodeIds.map((id) => [id, []]));
EDGES.forEach(([a, b, flags = {}]) => {
  if (!P[a] || !P[b]) throw new Error(`Muchie invalidă în walkGraph: ${a} – ${b}`);
  const len = dist(P[a], P[b]);
  const id = flags.id || `${a}~${b}`;
  ADJ[a].push({ to: b, len, flags, id });
  if (!flags.oneway) ADJ[b].push({ to: a, len, flags, id });
});

export const ROUTE_MODES = [
  { id: 'fast', label: 'Cel mai rapid' },
  { id: 'avoid', label: 'Cel mai puțin aglomerat' },
  { id: 'shortest', label: 'Cel mai scurt' },
  { id: 'accessible', label: 'Accesibil' },
];

export const nodePosition = (id) => P[id];
export const nodeZone = (id) => NODE_ZONE[id];
export const allNodeIds = () => nodeIds;

// Numele unui nod: reper cunoscut sau "lângă <cel mai apropiat POI>".
export function nodeLabel(id) {
  if (LANDMARKS[id]) return LANDMARKS[id];
  let best = null;
  let bestD = Infinity;
  POIS.forEach((p) => {
    const d = Math.hypot(p.x - P[id].x, p.y - P[id].y);
    if (d < bestD && p.category !== 'meeting') {
      bestD = d;
      best = p;
    }
  });
  return best ? `Lângă ${best.name}` : 'Alee';
}

export function nearestNode(x, y, filter) {
  let best = nodeIds[0];
  let bestD = Infinity;
  for (const id of nodeIds) {
    if (filter && !filter(id)) continue;
    const d = Math.hypot(P[id].x - x, P[id].y - y);
    if (d < bestD) {
      best = id;
      bestD = d;
    }
  }
  return best;
}

// Nodurile accesibile publicului (fără muchii restricționate, ex. VIP), calculate o dată.
let PUBLIC = null;
function publicNodes() {
  if (!PUBLIC) {
    PUBLIC = new Set(['prom3']);
    const stack = ['prom3'];
    while (stack.length) {
      const u = stack.pop();
      ADJ[u].forEach((e) => {
        if (!e.flags.restricted && !PUBLIC.has(e.to)) {
          PUBLIC.add(e.to);
          stack.push(e.to);
        }
      });
    }
  }
  return PUBLIC;
}

// Cel mai apropiat nod la care poate ajunge oricine (destinații, puncte de întâlnire).
export function publicNearestNode(x, y) {
  const pub = publicNodes();
  return nearestNode(x, y, (id) => pub.has(id));
}

// Ocuparea unui nod/muchii (0.2 dacă lipsește informația).
const nodeOcc = (id, occ) => occ[NODE_ZONE[id]]?.occ ?? 0.2;
const edgeOcc = (a, b, occ) => (nodeOcc(a, occ) + nodeOcc(b, occ)) / 2;

// Factorul de încetinire a mersului în mulțime (1 = liber).
export const crowdSlowdown = (o) => 1 + 1.6 * Math.max(0, o - 0.35) ** 1.5;

// Secunde pentru un segment, la viteza estimată în mulțime.
export const segmentSeconds = (units, o) => (units * METERS_PER_UNIT * crowdSlowdown(o)) / WALK_SPEED_MPS;

function edgeCost(mode, e, o) {
  let c;
  switch (mode) {
    case 'shortest':
      c = e.len;
      break;
    case 'avoid':
      c = e.len * (1 + 9 * Math.max(0, o - 0.6) ** 1.2 + 0.6 * o);
      break;
    default:
      c = segmentSeconds(e.len, o);
  }
  return o >= DANGER ? c * 6 : c; // densitate periculoasă: evitată, nu interzisă
}

// opts: { closures: Set<edgeId>, access: Set<'VIP'|...> }
function allowed(e, mode, opts) {
  if (opts.closures?.has(e.id)) return false;
  if (e.flags.restricted && !opts.access?.has(e.flags.restricted)) return false;
  if (mode === 'accessible' && (e.flags.sand || e.flags.steps)) return false;
  return true;
}

// Cele mai apropiate k noduri de un punct, cu costul de "agățare" (pornire multi-sursă).
// Evită ca o rută recalculată din mijlocul unei alei să întoarcă persoana la nodul din spate.
function startCosts(from, mode, occ, k = 3) {
  const o = occ[zoneAt(from.x, from.y)?.id]?.occ ?? 0.2;
  const near = nodeIds
    .map((id) => ({ id, d: Math.hypot(P[id].x - from.x, P[id].y - from.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .filter((n, i, arr) => i === 0 || n.d < arr[0].d + 130);
  const out = {};
  near.forEach((n) => {
    out[n.id] = mode === 'shortest' ? n.d : mode === 'avoid' ? n.d * (1 + o) : segmentSeconds(n.d, o);
  });
  return out;
}

// Arborele de drumuri minime (cost în unitatea modului). `start` = id de nod sau { id: costInițial }.
function shortestTree(start, mode, occ, opts = {}) {
  const costs = typeof start === 'string' ? { [start]: 0 } : { ...start };
  const prev = {};
  const done = new Set();
  // grafurile sunt mici (~70 noduri) — o căutare liniară e suficientă și lizibilă
  while (true) {
    let u = null;
    let best = Infinity;
    for (const id in costs) {
      if (!done.has(id) && costs[id] < best) {
        best = costs[id];
        u = id;
      }
    }
    if (u === null) break;
    done.add(u);
    for (const e of ADJ[u]) {
      if (!allowed(e, mode, opts)) continue;
      const c = costs[u] + edgeCost(mode, e, edgeOcc(u, e.to, occ));
      if (costs[e.to] === undefined || c < costs[e.to]) {
        costs[e.to] = c;
        prev[e.to] = u;
      }
    }
  }
  return { costs, prev };
}

function pathFromTree(tree, start, goal) {
  if (tree.costs[goal] === undefined) return null;
  const path = [goal];
  // urcăm până la o sursă (nodul de start sau unul din nodurile de pornire multi-sursă)
  while (tree.prev[path[0]] !== undefined && path[0] !== start) path.unshift(tree.prev[path[0]]);
  return path;
}

// Măsoară o polilinie de noduri: unități, secunde (cu aglomerație), aglomerație medie, pericol.
function measure(points, ids, occ) {
  let units = 0;
  let seconds = 0;
  let crowdSum = 0;
  let maxOcc = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = dist(points[i], points[i + 1]);
    const inner = i > 0 && i < points.length - 2;
    const o = inner ? edgeOcc(ids[i - 1], ids[i], occ) : occ[zoneAt(points[i].x, points[i].y)?.id]?.occ ?? 0.2;
    units += len;
    seconds += segmentSeconds(len, o);
    crowdSum += o * len;
    maxOcc = Math.max(maxOcc, o);
  }
  return { units, seconds, avgCrowd: units ? crowdSum / units : 0, maxOcc };
}

// Rută între două puncte oarecare. `occ` = { zoneId: { occ } } din snapshot.
// opts: { closures, access } — vezi allowed().
export function findRoute(from, to, mode = 'fast', occ = {}, opts = {}) {
  const tree = shortestTree(startCosts(from, mode, occ), mode, occ, opts);
  // ținta: cel mai bun nod ACCESIBIL dintre cele apropiate (ex. nu nodul VIP)
  const ends = startCosts(to, mode, occ);
  let b = null;
  let bestEnd = Infinity;
  Object.entries(ends).forEach(([id, c]) => {
    if (tree.costs[id] !== undefined && tree.costs[id] + c < bestEnd) {
      bestEnd = tree.costs[id] + c;
      b = id;
    }
  });
  if (!b) return null;
  const ids = pathFromTree(tree, null, b);
  if (!ids) return null;
  const points = [from, ...ids.map((id) => P[id]), to];
  const m = measure(points, ids, occ);
  return {
    mode,
    points: points.map((p) => [p.x, p.y]),
    nodes: ids,
    units: m.units,
    minutes: m.seconds / 60,
    seconds: m.seconds,
    avgCrowd: m.avgCrowd,
    warnings: m.maxOcc >= DANGER ? ['Traseul trece printr-o zonă cu densitate foarte ridicată — urmați indicațiile personalului.'] : [],
  };
}

// Timpii de mers (secunde) de la un punct oarecare la TOATE nodurile — baza Smart Meet.
// Include segmentul de "agățare" de cel mai apropiat nod.
export function travelTimesFrom(from, occ = {}, opts = {}) {
  const tree = shortestTree(startCosts(from, 'fast', occ), 'fast', occ, opts);
  return { start: null, times: tree.costs, tree };
}

// Rută dintr-un arbore deja calculat (evită un Dijkstra în plus).
export function routeFromTimes(tt, from, goalNode, occ = {}, to = null) {
  const ids = pathFromTree(tt.tree, tt.start, goalNode);
  if (!ids) return null;
  const end = to || P[goalNode];
  const points = [from, ...ids.map((id) => P[id]), end];
  const m = measure(points, ids, occ);
  return { points: points.map((p) => [p.x, p.y]), nodes: ids, units: m.units, seconds: m.seconds, minutes: m.seconds / 60, avgCrowd: m.avgCrowd };
}

// Lungimea unui drum între noduri (fără aglomerație) — folosit de simularea prietenilor.
export function pathBetweenNodes(a, b) {
  if (a === b) return { points: [P[a]], units: 0 };
  const ids = pathFromTree(shortestTree(a, 'shortest', {}), a, b);
  const points = ids.map((id) => P[id]);
  let units = 0;
  for (let i = 0; i < points.length - 1; i++) units += dist(points[i], points[i + 1]);
  return { points, units };
}

export function neighbors(id) {
  return ADJ[id].map((e) => e.to);
}
