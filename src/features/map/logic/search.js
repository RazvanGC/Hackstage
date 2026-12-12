// Căutare locală, tolerantă la diacritice, în POI-uri, prieteni și zone.
import { POIS } from '../data/pois';
import { CATEGORIES } from '../data/categories';
import { ZONES } from '../data/zones';
import { normalize } from './geo';

export function search(query, snapshot) {
  const q = normalize(query.trim());
  if (!q) return [];
  const score = (text) => {
    const n = normalize(text);
    if (n.startsWith(q)) return 3;
    if (n.split(/\s+/).some((w) => w.startsWith(q))) return 2;
    return n.includes(q) ? 1 : 0;
  };

  const results = [];
  POIS.forEach((p) => {
    if (!snapshot.pois[p.id].visible) return;
    const s = Math.max(score(p.name), score(CATEGORIES[p.category].label) * 0.8, score(p.details?.cuisine || '') * 0.9);
    if (s > 0) results.push({ type: 'poi', id: p.id, score: s, poi: p });
  });
  snapshot.friends.forEach((f) => {
    const s = score(f.name);
    if (s > 0) results.push({ type: 'friend', id: f.id, score: s + 0.5, friend: f });
  });
  ZONES.forEach((z) => {
    const s = score(z.name);
    if (s > 0 && !results.some((r) => r.poi?.zoneId === z.id && r.score >= s)) {
      results.push({ type: 'zone', id: z.id, score: s * 0.7, zone: z });
    }
  });
  return results.sort((a, b) => b.score - a.score).slice(0, 20);
}
