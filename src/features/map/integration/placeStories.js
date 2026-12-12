// Story-urile unui loc de pe hartă: cele mai apreciate postări de acolo.
//
// Postările aplicației (src/data/hooks.js → useStoryPosts) sunt legate de „ariile”
// aplicației (promenada, beraria, arena…), nu de POI-urile hărții. Aici traducem
// POI → arie: potrivire exactă (integration/appAreas.js), aceeași zonă, sau cea mai
// apropiată arie (atunci story-urile sunt „din apropiere”).
import { useMemo } from 'react';
import { useAppState } from '../../../state/AppState';
import { useAreas, useFood, useStoryPosts } from '../../../data/hooks';
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';
import { selectionForArea } from './appAreas';

const NEARBY_UNITS = 170; // ~85 m

function placeOf(sel) {
  if (!sel) return null;
  if (sel.type === 'poi') {
    const p = poiById[sel.id];
    return p ? { x: p.x, y: p.y, zoneId: p.zoneId, poiId: p.id } : null;
  }
  const z = zoneById[sel.id];
  return z ? { x: z.x, y: z.y, zoneId: z.id } : null;
}

export function areaForPoi(poi, areas) {
  if (!poi) return null;
  let best = null;
  for (const a of areas) {
    const place = placeOf(selectionForArea(a.id));
    if (!place) continue;
    if (place.poiId === poi.id || place.zoneId === poi.zoneId) return { area: a, exact: true };
    const d = Math.hypot(place.x - poi.x, place.y - poi.y);
    if (d < NEARBY_UNITS && (!best || d < best.d)) best = { area: a, exact: false, d };
  }
  return best;
}

// Cele mai apreciate story-uri (live-urile primele, apoi după like-uri), maxim `limit`.
export function useTopStories(poi, limit = 6) {
  const areas = useAreas();
  const food = useFood(); // postările pot fi etichetate și cu un loc de mâncare (KFC, Trevi…)
  const { liked } = useAppState();
  const match = useMemo(() => {
    const own = (food ?? []).find((f) => selectionForArea(f.id)?.id === poi?.id);
    return own ? { area: own, exact: true } : areaForPoi(poi, areas ?? []);
  }, [poi, areas, food]);
  const posts = useStoryPosts(match?.area.id ?? '__none__');
  const top = useMemo(
    () =>
      posts
        .map((p) => ({ ...p, score: (p.likes ?? 0) + (liked?.[p.id] && !p.likedByMe ? 1 : 0) }))
        .sort((a, b) => (b.type === 'live') - (a.type === 'live') || b.score - a.score)
        .slice(0, limit),
    [posts, liked, limit]
  );
  return { area: match?.area ?? null, exact: !!match?.exact, stories: match ? top : [] };
}
