// Data access for screens. Today these read mock data; the Supabase and ML
// owners replace the bodies (same return shapes) and the screens keep working.
import { useMemo } from 'react';
import { useProfile } from '../state/ProfileState';
import { useAppState } from '../state/AppState';
import { timeAgo, usePreviews } from '../services/previews';
import { AREAS, EVENTS, FESTIVALS, FOOD, ME, NIBIRU, RECOMMENDATIONS, ZONES, areaById } from './mock';
import { AGE_RULES, DEMO, PLACE_INFO, SCHEDULE } from './schedule';
import { makeTiming } from './timing';

export const useMe = () => ME;

// All venues with live crowd + ML forecast.
export const useAreas = () => AREAS;

// Food & drinks, shortest line first.
export const useFood = () => useMemo(() => [...FOOD].sort((a, b) => a.wait - b.wait), []);

// Concerts (live / tonight first), joined with their venue.
export const useEvents = () => useMemo(() => EVENTS.map((e) => ({ ...e, area: areaById(e.areaId) })), []);

export const useFestivals = () => FESTIVALS;

// ---- Journey („Seara ta”) ----------------------------------------------------
// Static for the demo, so built once. Supabase / ML replace these with the
// same shapes (see src/data/schedule.js and src/data/timing.js).

// Every place the planner can send you: venues + food spots, with hours and
// minAge. type: 'venue' | 'food' (FOOD already uses `kind` for the cuisine).
const PLACES = [
  ...AREAS.map((a) => ({ ...a, type: 'venue' })),
  ...FOOD.map((f) => ({ ...f, type: 'food' })),
].map((p) => ({ ...p, ...PLACE_INFO[p.id] }));

// Demo clock: starts at 22:15 when the app opens and runs in real time.
// TODO: the real clock (minutes from midnight of the festival day) in production.
const APP_START = Date.now();
const minuteNow = () => DEMO.now + Math.floor((Date.now() - APP_START) / 60000);

// The gate is a place too: the evening starts there.
const TIMING = { ...makeTiming([...PLACES, ...ZONES], DEMO.now), year: DEMO.year, minuteNow };

// Tonight's activities: concerts, shows, rides, museum, food.
export const useSchedule = () => SCHEDULE;

export const usePlaces = () => PLACES;

// Age groups, alcohol age, per-group end of evening and preference weights.
export const useAgeRules = () => AGE_RULES;

// { now, year, minuteNow(), walkMin(a, b), crowdAt(placeId, minute), waitAt(placeId, minute) }
// `now` is when the forecasts were made (22:15), in minutes from midnight.
// minuteNow() is the clock: call it in event handlers, not while rendering.
export const useTiming = () => TIMING;

// Personal recommendations, joined with their venue.
export function useRecommendations() {
  const { stats } = useProfile();
  const personal = new Map();
  for (const pick of stats.picks) {
    if (!personal.has(pick.areaId)) personal.set(pick.areaId, pick);
  }
  const ids = new Set([...personal.keys(), ...RECOMMENDATIONS.map(item => item.areaId)]);
  return Array.from(ids, areaId => ({
    ...RECOMMENDATIONS.find(item => item.areaId === areaId),
    areaId, area:areaById(areaId), pick:personal.get(areaId)
  })).filter(item => item.area);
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
