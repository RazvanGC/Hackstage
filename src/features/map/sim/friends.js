// Poziția simulată a prietenilor la ora t. Fiecare prieten stă într-un nod,
// apoi pleacă spre următorul la timp ca să ajungă exact la ora din itinerariu
// (mers realist, nu teleportare). Fără urmărire reală (spec. §08).
import { FRIENDS, ME } from '../data/friends';
import { pathBetweenNodes, nodePosition } from '../logic/routing';
import { walkMinutes } from '../logic/geo';

// Pre-calcul o singură dată: drumul dintre opriri.
const LEGS = Object.fromEntries(
  [...FRIENDS, ME].map((f) => [
    f.id,
    f.itinerary.slice(0, -1).map(([t0, n0], i) => {
      const [t1, n1] = f.itinerary[i + 1];
      const path = pathBetweenNodes(n0, n1);
      const travel = Math.min(t1 - t0, walkMinutes(path.units) * 1.25);
      return { t0, t1, depart: t1 - travel, path };
    }),
  ])
);

function alongPath(points, k) {
  if (points.length === 1) return points[0];
  const lens = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const l = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    lens.push(l);
    total += l;
  }
  let d = k * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i]) {
      const r = lens[i] ? d / lens[i] : 0;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * r,
        y: points[i].y + (points[i + 1].y - points[i].y) * r,
      };
    }
    d -= lens[i];
  }
  return points[points.length - 1];
}

export function friendPosition(friend, t) {
  const legs = LEGS[friend.id];
  if (!legs.length) return nodePosition(friend.itinerary[0][1]);
  if (t <= legs[0].t0) return legs[0].path.points[0];
  for (const leg of legs) {
    if (t <= leg.t1) {
      if (t < leg.depart) return leg.path.points[0];
      return alongPath(leg.path.points, (t - leg.depart) / (leg.t1 - leg.depart));
    }
  }
  const last = legs[legs.length - 1].path.points;
  return last[last.length - 1];
}

export function friendIsMoving(friend, t) {
  return (LEGS[friend.id] || []).some((l) => t > l.depart && t < l.t1);
}
