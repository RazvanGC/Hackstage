<<<<<<< Updated upstream
// Data access for screens. Today these read mock data; the Supabase and ML
// owners replace the bodies (same return shapes) and the screens keep working.
import { useMemo } from 'react';
import { useAppState } from '../state/AppState';
import { timeAgo, usePreviews } from '../services/previews';
import { AREAS, EVENTS, FESTIVALS, FOOD, ME, NIBIRU, RECOMMENDATIONS, areaById } from './mock';

export const useMe = () => ME;

// All venues with live crowd + ML forecast.
export const useAreas = () => AREAS;

// Food & drinks, shortest line first.
export const useFood = () => useMemo(() => [...FOOD].sort((a, b) => a.wait - b.wait), []);

// Concerts (live / tonight first), joined with their venue.
export const useEvents = () => useMemo(() => EVENTS.map((e) => ({ ...e, area: areaById(e.areaId) })), []);

export const useFestivals = () => FESTIVALS;

// Personal recommendations, joined with their venue.
export function useRecommendations() {
  return useMemo(
    () => RECOMMENDATIONS.map((r) => ({ ...r, area: areaById(r.areaId) })).filter((r) => r.area),
    []
  );
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// A preview filmed with "+" (src/services/previews.js, Supabase) in post shape,
// so it shows up in stories and the feed like any other post.
const previewToPost = (p) => ({
  id: p.id,
  user: { id: p.user, name: p.user, handle: `@${p.user}`, avatar: null },
  areaId: p.areaId,
  time: timeAgo(p.createdAt),
  type: 'video',
  duration: p.durationS ? clock(p.durationS) : undefined,
  durationS: p.durationS,
  videoUrl: p.videoUrl,
  media: p.thumb ?? areaById(p.areaId)?.cover,
  caption: p.caption,
  likes: 0,
});

// Everything posted: previews from the last 30 min first, then the rest.
function useAllPosts() {
  const { posts } = useAppState();
  const { items } = usePreviews();
  return useMemo(() => [...items.map(previewToPost), ...posts], [items, posts]);
}

// Feed posts, newest first (official camera clips that are story-only are left out).
export function useFeed() {
  const all = useAllPosts();
  return useMemo(() => all.filter((p) => p.inFeed !== false), [all]);
}

// Posts behind one story bubble: the official account, or one venue.
// Live camera first, then the rest newest first.
export function useStoryPosts(storyId) {
  const all = useAllPosts();
  return useMemo(() => {
    const list = all.filter((p) => (storyId === NIBIRU.id ? p.user.official : p.areaId === storyId));
    return [...list.filter((p) => p.type === 'live'), ...list.filter((p) => p.type !== 'live')];
  }, [all, storyId]);
}

// Story bubbles on Home: the official account first, then every venue with posts.
// Unseen before seen, like Instagram; `live` when a camera or a user streams there.
export function useStories() {
  const all = useAllPosts();
  const { seen } = useAppState();
  return useMemo(() => {
    const story = (id, name, list, fallback) => {
      const latest = list[0];
      const live = list.find((p) => p.type === 'live');
      return {
        id,
        name,
        official: id === NIBIRU.id,
        live: !!live,
        thumb: id === NIBIRU.id ? NIBIRU.avatar : (live ?? latest)?.media ?? fallback,
        latestId: latest?.id,
        unseen: !!latest && seen[id] !== latest.id,
      };
    };
    const venues = AREAS.map((a) => story(a.id, a.name, all.filter((p) => p.areaId === a.id), a.cover)).filter(
      (s) => s.latestId
    );
    const official = story(NIBIRU.id, NIBIRU.name, all.filter((p) => p.user.official));
    return [official, ...venues.filter((s) => s.unseen), ...venues.filter((s) => !s.unseen)];
  }, [all, seen]);
}

export function useComments(postId) {
  const { comments } = useAppState();
  return comments[postId] ?? [];
}
=======
// Data access for screens. Today these read mock data; the Supabase and ML
// owners replace the bodies (same return shapes) and the screens keep working.
import { useMemo } from 'react';
import { useAppState } from '../state/AppState';
import { AREAS, LIVES, ME, RECOMMENDATIONS, areaById } from './mock';

export const useMe = () => ME;

// All areas with live crowd + ML forecast.
export const useAreas = () => AREAS;

// Personal recommendations, joined with their area.
export function useRecommendations() {
  return useMemo(
    () => RECOMMENDATIONS.map((r) => ({ ...r, area: areaById(r.areaId) })).filter((r) => r.area),
    []
  );
}

// Lives / previews running right now.
export function useLives() {
  return useMemo(() => LIVES.map((l) => ({ ...l, area: areaById(l.areaId) })), []);
}

// Feed posts, newest first.
export function useFeed() {
  return useAppState().posts;
}
>>>>>>> Stashed changes
