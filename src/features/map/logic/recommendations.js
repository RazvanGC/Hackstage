// Smart Recommendations (spec. §08): reguli simple, EXPLICABILE —
// fiecare recomandare are un `reason` pe care utilizatorul îl vede.
// Nu atribuim activitate reală unei locații: totul vine din snapshot-ul simulat.
import { POIS, poiById } from '../data/pois';
import { ZONES, zoneById } from '../data/zones';
import { dist, formatDistance, formatMinutes, walkMinutes } from './geo';
import { crowdLevel } from './levels';

const fmtRating = (r) => `★ ${r.toFixed(1).replace('.', ',')}`;

function openWithQueue(snapshot, category) {
  return POIS.filter((p) => {
    const s = snapshot.pois[p.id];
    return p.category === category && s.visible && s.status === 'open' && !s.reportedClosed && !p.details?.restricted;
  });
}

function bestBy(list, score) {
  let best = null;
  let bestScore = -Infinity;
  list.forEach((x) => {
    const s = score(x);
    if (s > bestScore) {
      bestScore = s;
      best = x;
    }
  });
  return best;
}

export function recommendFood(snapshot, from) {
  const p = bestBy(openWithQueue(snapshot, 'food'), (x) => {
    const q = snapshot.pois[x.id].queue;
    return x.details.rating * 2 - (q?.wait ?? 0) / 3 - walkMinutes(dist(from, x)) / 2;
  });
  if (!p) return null;
  const q = snapshot.pois[p.id].queue;
  return {
    id: `food-${p.id}`,
    icon: 'utensils',
    title: p.name,
    subtitle: 'Mâncare fără să aștepți mult',
    reason: `${formatMinutes(q?.wait ?? 0)} coadă · ${formatDistance(dist(from, p))} · ${fmtRating(p.details.rating)}`,
    target: { type: 'poi', id: p.id },
  };
}

export function recommendBar(snapshot, from) {
  const list = [...openWithQueue(snapshot, 'bar'), ...openWithQueue(snapshot, 'cafe')];
  const p = bestBy(list, (x) => -(snapshot.pois[x.id].queue?.wait ?? 0) - walkMinutes(dist(from, x)));
  if (!p) return null;
  const q = snapshot.pois[p.id].queue;
  return {
    id: `bar-${p.id}`,
    icon: 'beer',
    title: p.name,
    subtitle: 'Bar cu așteptare mică',
    reason: `${formatMinutes(q?.wait ?? 0)} la bar · ${formatDistance(dist(from, p))}`,
    target: { type: 'poi', id: p.id },
  };
}

// Toaleta cu cel mai mic timp total (mers + coadă), penalizată de curățenie slabă.
export function recommendRestroom(snapshot, from, { accessible = false } = {}) {
  const list = openWithQueue(snapshot, 'wc').filter((p) => !accessible || p.details.accessible);
  const total = (p) => walkMinutes(dist(from, p)) + (snapshot.pois[p.id].queue?.wait ?? 0);
  const p = bestBy(list, (x) => -total(x) + (snapshot.pois[x.id].cleanliness - 4) * 2);
  if (!p) return null;
  const s = snapshot.pois[p.id];
  return {
    id: `wc-${p.id}`,
    icon: 'toilet',
    title: p.name,
    subtitle: accessible ? 'Toaletă accesibilă, liberă' : 'Toaletă curată și liberă',
    reason: `${formatMinutes(walkMinutes(dist(from, p)))} mers + ${formatMinutes(s.queue?.wait ?? 0)} coadă · curățenie ${s.cleanliness.toString().replace('.', ',')}`,
    target: { type: 'poi', id: p.id },
  };
}

export function recommendQuiet(snapshot) {
  const z = bestBy(
    ZONES.filter((x) => x.quiet && snapshot.zones[x.id].occ != null),
    (x) => -snapshot.zones[x.id].occ
  );
  if (!z) return null;
  const poi = POIS.find((p) => p.category === 'quiet' && p.zoneId === z.id) || POIS.find((p) => p.zoneId === z.id);
  return {
    id: `quiet-${z.id}`,
    icon: 'trees',
    title: z.name,
    subtitle: 'Zonă liniștită',
    reason: `Ocupare ${Math.round(snapshot.zones[z.id].occ * 100)}% · ${crowdLevel(snapshot.zones[z.id].occ).label.toLowerCase()}`,
    target: poi ? { type: 'poi', id: poi.id } : null,
  };
}

export function recommendParty(snapshot) {
  const id = snapshot.trending.find((zid) => ['dj', 'promenade', 'stage'].includes(zoneById[zid].group)) || snapshot.trending[0];
  if (!id) return null;
  const z = zoneById[id];
  const friendsThere = snapshot.friends.filter((f) => f.zoneId === id).length;
  const poi = POIS.find((p) => p.zoneId === id && ['music', 'stage', 'bar'].includes(p.category));
  return {
    id: `party-${id}`,
    icon: 'partyPopper',
    title: z.name,
    subtitle: 'Petrecere în creștere',
    reason: `Popularitate în creștere${friendsThere ? ` · ${friendsThere} ${friendsThere === 1 ? 'prieten' : 'prieteni'} acolo` : ''}`,
    target: poi ? { type: 'poi', id: poi.id } : null,
  };
}

export function recommendFriendsSpot(snapshot) {
  const counts = {};
  snapshot.friends.forEach((f) => {
    if (f.zoneId) counts[f.zoneId] = (counts[f.zoneId] || 0) + 1;
  });
  const [zid, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [];
  if (!zid || n < 2) return null;
  const poi = POIS.find((p) => p.zoneId === zid);
  return {
    id: `friends-${zid}`,
    icon: 'users',
    title: zoneById[zid].name,
    subtitle: 'Locul cu cei mai mulți prieteni',
    reason: `${n} prieteni acolo acum`,
    target: poi ? { type: 'poi', id: poi.id } : null,
  };
}

export function recommendAttraction(snapshot, from) {
  const list = [...openWithQueue(snapshot, 'attraction'), ...openWithQueue(snapshot, 'gaming')];
  const p = bestBy(list, (x) => (x.details.rating ?? 4) * 2 - (snapshot.pois[x.id].queue?.wait ?? 0) / 2 - walkMinutes(dist(from, x)) / 3);
  if (!p) return null;
  return {
    id: `fun-${p.id}`,
    icon: 'ferrisWheel',
    title: p.name,
    subtitle: 'Atracție fără coadă lungă',
    reason: `${formatMinutes(snapshot.pois[p.id].queue?.wait ?? 0)} coadă · ${formatDistance(dist(from, p))}`,
    target: { type: 'poi', id: p.id },
  };
}

export function buildRecommendations(snapshot) {
  const from = snapshot.me;
  return [
    recommendFood(snapshot, from),
    recommendRestroom(snapshot, from),
    recommendParty(snapshot),
    recommendBar(snapshot, from),
    recommendQuiet(snapshot),
    recommendFriendsSpot(snapshot),
    recommendAttraction(snapshot, from),
  ].filter(Boolean);
}

// "Alternativă apropiată" pentru un restaurant/bar cu coadă mare (spec. §06–§07).
export function nearbyAlternative(snapshot, poi) {
  const current = snapshot.pois[poi.id].queue?.wait ?? 0;
  const list = openWithQueue(snapshot, poi.category).filter((p) => p.id !== poi.id && dist(p, poi) < 420);
  const alt = bestBy(list, (x) => -(snapshot.pois[x.id].queue?.wait ?? 0) - dist(x, poi) / 80);
  if (!alt) return null;
  const altWait = snapshot.pois[alt.id].queue?.wait ?? 0;
  if (altWait >= current - 2) return null;
  return { poi: alt, wait: altWait, distance: dist(alt, poi) };
}

// Punct de întâlnire convenabil: minimizează drumul celui mai depărtat + aglomerația.
export function suggestMeetingPoint(snapshot, a, b) {
  const list = POIS.filter((p) => p.category === 'meeting' || p.category === 'quiet');
  return bestBy(list, (p) => {
    const worst = Math.max(dist(a, p), dist(b, p));
    const occ = snapshot.zones[p.zoneId]?.occ ?? 0.3;
    return -worst - occ * 250;
  });
}

export { poiById };
