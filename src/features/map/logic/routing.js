// Smart Navigation (spec. §08): Dijkstra pe graful pietonal propriu.
//
// Moduri:
//   shortest   – distanța minimă
//   fast       – timpul estimat (viteza scade în zonele aglomerate)
//   avoid      – evită zonele foarte aglomerate (penalizare puternică peste 60%)
//   accessible – exclude aleile de nisip / treptele (dacă infrastructura e confirmată)
//
// Ruta pornește din poziția exactă, se "agață" de cel mai apropiat nod,
// și se termină în poziția exactă a destinației.
import { EDGES, NODES } from '../data/walkGraph';
import { WALK_SPEED_MPS, METERS_PER_UNIT } from '../constants';
import { dist, zoneAt } from './geo';

const nodeIds = Object.keys(NODES);
const P = Object.fromEntries(nodeIds.map((id) => [id, { x: NODES[id][0], y: NODES[id][1] }]));
const NODE_ZONE = Object.fromEntries(nodeIds.map((id) => [id, zoneAt(P[id].x, P[id].y)?.id ?? null]));

const ADJ = Object.fromEntries(nodeIds.map((id) => [id, []]));
EDGES.forEach(([a, b, flags = {}]) => {
  if (!P[a] || !P[b]) throw new Error(`Muchie invalidă în walkGraph: ${a} – ${b}`);
  const len = dist(P[a], P[b]);
  ADJ[a].push({ to: b, len, flags });
  ADJ[b].push({ to: a, len, flags });
});

export const ROUTE_MODES = [
  { id: 'fast', label: 'Cel mai rapid' },
  { id: 'avoid', label: 'Evită aglomerația' },
  { id: 'shortest', label: 'Cel mai scurt' },
  { id: 'accessible', label: 'Accesibil' },
];

export function nodePosition(id) {
  return P[id];
}

export function nearestNode(x, y) {
  let best = nodeIds[0];
  let bestD = Infinity;
  for (const id of nodeIds) {
    const d = Math.hypot(P[id].x - x, P[id].y - y);
    if (d < bestD) {
      best = id;
      bestD = d;
    }
  }
  return best;
}

// Ocuparea unei muchii = media nodurilor (0 dacă lipsește informația).
function edgeOcc(a, b, occ) {
  const oa = occ[NODE_ZONE[a]]?.occ ?? 0.2;
  const ob = occ[NODE_ZONE[b]]?.occ ?? 0.2;
  return (oa + ob) / 2;
}

// Factorul de încetinire a mersului în mulțime (1 = liber).
export const crowdSlowdown = (o) => 1 + 1.6 * Math.max(0, o - 0.35) ** 1.5;

function edgeCost(mode, len, o) {
  switch (mode) {
    case 'shortest':
      return len;
    case 'avoid':
      return len * (1 + 9 * Math.max(0, o - 0.6) ** 1.2 + 0.6 * o);
    default:
      return len * crowdSlowdown(o);
  }
}

function dijkstra(start, goal, mode, occ) {
  const costs = { [start]: 0 };
  const prev = {};
  const done = new Set();
  // grafurile sunt mici (~60 noduri) — o căutare liniară e suficientă și lizibilă
  while (true) {
    let u = null;
    let best = Infinity;
    for (const id in costs) {
      if (!done.has(id) && costs[id] < best) {
        best = costs[id];
        u = id;
      }
    }
    if (u === null) return null;
    if (u === goal) break;
    done.add(u);
    for (const e of ADJ[u]) {
      if (mode === 'accessible' && (e.flags.sand || e.flags.steps)) continue;
      const c = costs[u] + edgeCost(mode, e.len, edgeOcc(u, e.to, occ));
      if (costs[e.to] === undefined || c < costs[e.to]) {
        costs[e.to] = c;
        prev[e.to] = u;
      }
    }
  }
  const path = [goal];
  while (path[0] !== start) path.unshift(prev[path[0]]);
  return path;
}

// Rută între două puncte oarecare. `occ` = { zoneId: { occ } } din snapshot.
export function findRoute(from, to, mode = 'fast', occ = {}) {
  const a = nearestNode(from.x, from.y);
  const b = nearestNode(to.x, to.y);
  const ids = a === b ? [a] : dijkstra(a, b, mode, occ);
  if (!ids) return null;

  const points = [from, ...ids.map((id) => P[id]), to];
  let units = 0;
  let seconds = 0;
  let crowdSum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = dist(points[i], points[i + 1]);
    const o =
      i > 0 && i < points.length - 2 ? edgeOcc(ids[i - 1], ids[i], occ) : occ[zoneAt(points[i].x, points[i].y)?.id]?.occ ?? 0.2;
    units += len;
    seconds += (len * METERS_PER_UNIT * crowdSlowdown(o)) / WALK_SPEED_MPS;
    crowdSum += o * len;
  }
  return {
    mode,
    points: points.map((p) => [p.x, p.y]),
    nodes: ids,
    units,
    minutes: seconds / 60,
    avgCrowd: units ? crowdSum / units : 0,
  };
}

// Lungimea unui drum între noduri (fără aglomerație) — folosit de simularea prietenilor.
export function pathBetweenNodes(a, b) {
  if (a === b) return { points: [P[a]], units: 0 };
  const ids = dijkstra(a, b, 'shortest', {});
  const points = ids.map((id) => P[id]);
  let units = 0;
  for (let i = 0; i < points.length - 1; i++) units += dist(points[i], points[i + 1]);
  return { points, units };
}
