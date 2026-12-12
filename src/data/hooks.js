// Data access for screens. Today these read mock data; the Supabase and ML
// owners replace the bodies (same return shapes) and the screens keep working.
import { useMemo } from 'react';
import { useAppState } from '../state/AppState';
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

// Feed posts, newest first (official camera clips that are story-only are left out).
export function useFeed() {
  const { posts } = useAppState();
  return useMemo(() => posts.filter((p) => p.inFeed !== false), [posts]);
}

// Posts behind one story bubble: the official account, or one venue.
// Live camera first, then the rest newest first.
export function useStoryPosts(storyId) {
  const { posts } = useAppState();
  return useMemo(() => {
    const list = posts.filter((p) => (storyId === NIBIRU.id ? p.user.official : p.areaId === storyId));
    return [...list.filter((p) => p.type === 'live'), ...list.filter((p) => p.type !== 'live')];
  }, [posts, storyId]);
}

// Story bubbles on Home: the official account first, then every venue with posts.
// Unseen before seen, like Instagram; `live` when a camera or a user streams there.
export function useStories() {
  const { posts, seen } = useAppState();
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
    const venues = AREAS.map((a) => story(a.id, a.name, posts.filter((p) => p.areaId === a.id), a.cover)).filter(
      (s) => s.latestId
    );
    const official = story(NIBIRU.id, NIBIRU.name, posts.filter((p) => p.user.official));
    return [official, ...venues.filter((s) => s.unseen), ...venues.filter((s) => !s.unseen)];
  }, [posts, seen]);
}

export function useComments(postId) {
  const { comments } = useAppState();
  return comments[postId] ?? [];
}
