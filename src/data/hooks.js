// Data access for screens. Reads src/state/AppState.js, which is backed by
// Supabase when configured (.env.local) and by mock.js otherwise. Return
// shapes are the same either way, so screens never need to know.
import { useMemo } from 'react';
import { useProfile } from '../state/ProfileState';
import { useAppState } from '../state/AppState';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { timeAgo, usePreviews } from '../services/previews';
import { AREAS, EVENTS, FESTIVALS, FOOD, LIVES, ME, NIBIRU, ZONES, areaById } from './mock';
import { AGE_RULES, DEMO, PLACE_INFO, SCHEDULE } from './schedule';
import { makeTiming } from './timing';
import { modelLocations } from '../ml/localData';
import { personalizedRecommendations } from '../ml/personalized';
import { activities as festivalActivities } from './activities';

// { id, name, firstName, handle, avatar, tastes } (+ followers / following from Supabase).
// Supabase profile first; until it loads, built from the signed-in account; else the demo ME.
export function useMe() {
  const { me } = useAppState();
  const { user } = useAuth();
  return useMemo(() => {
    if (me) return me;
    if (!user || user.demo) return ME;
    const displayName = user.displayName || user.email.split('@')[0];
    return {
      ...ME,
      id: user.id,
      name: displayName,
      firstName: displayName.split(' ')[0],
      handle: `@${displayName.toLowerCase().replace(/\s+/g, '')}`,
      avatar: user.user_metadata?.avatar_url || `https://i.pravatar.cc/150?u=${user.id}`,
    };
  }, [me, user]);
}

// All venues with live crowd + forecast: crowd[] (last value = now), forecast { 30, 60 }.
// Supabase (live) when configured; otherwise the mock venues with the local
// ML forecast (Adriana, src/ml).
export function useAreas() {
  const { areas, forecasts } = useAppState();
  return useMemo(() => isSupabaseConfigured ? (areas ?? []) : AREAS.map((area) => ({ ...area, ...forecasts[area.id] })), [areas, forecasts]);
}

// Food & drinks, shortest line first.
export function useFood() {
  const { food, forecasts } = useAppState();
  return useMemo(
    () => [...(isSupabaseConfigured ? (food ?? []) : FOOD.map((f) => ({ ...f, ...forecasts[f.id] })))].sort((a, b) => a.wait - b.wait),
    [food, forecasts]
  );
}

// Concerts (live / tonight first), joined with their venue.
export function useEvents() {
  const {events} = useProfile();
  return useMemo(() => events.map(event => ({
    ...event, poster:EVENTS.find(item=>item.id===event.id)?.poster,area:areaById(event.areaId)
  })),[events]);
}

export const useFestivals = () => FESTIVALS;

// ---- Journey („Seara ta”) ----------------------------------------------------
// Static for the demo, so built once from the mock venues (not the live
// Supabase areas yet). Supabase / ML replace these with the same shapes
// (see src/data/schedule.js and src/data/timing.js).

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

export function useLives() {
  const areas = useAreas();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => LIVES.map((l) => ({ ...l, area: areaById(l.areaId) })), [areas]);
}

// Zones (and Alexia's account advice) share the same forecast: from the live
// crowd snapshots when Supabase is configured (never the demo crowd); without
// Supabase, the local ML forecast on simulated data (Adriana), so the demo works.
export function useForecastAreas() {
  return useAreas();
}

export function useRecommendations() {
  const { profile, events } = useProfile();
  const areas = useAreas();
  const food = useFood();
  return useMemo(() => {
    const places = [...areas, ...food];
    const lookup = new Map(places.map((place) => [place.id, place]));
    const catalog = modelLocations.filter((location) => lookup.has(location.id)).map((location) => ({
      ...location, status: lookup.get(location.id).status,
    }));
    const forecasts = Object.fromEntries(places.map((place) => [place.id, place]));
    return personalizedRecommendations(catalog, profile, events, festivalActivities, forecasts, profile.interests.includes('quiet-crowd'))
      .filter((item) => item.compatibility == null || item.compatibility > 0)
      .map((item) => ({
        ...item, areaId: item.id, area: lookup.get(item.id),
        hasForecast: Number.isFinite(lookup.get(item.id)?.forecast?.[30]) && Number.isFinite(lookup.get(item.id)?.crowd?.at(-1)),
      }));
  }, [areas, food, profile, events]);
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// A preview filmed with "+" (src/services/previews.js) in post shape, so it
// shows up in stories and the feed like any other post.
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

// Everything posted. With Supabase a preview is also a post (same id, made by a
// database trigger), so previews only fill the gap until the feed reloads.
function useAllPosts() {
  const { posts } = useAppState();
  const { items } = usePreviews();
  return useMemo(() => {
    const ids = new Set(posts.map((p) => p.id));
    return [...items.filter((p) => !ids.has(p.id)).map(previewToPost), ...posts];
  }, [items, posts]);
}

export function useFeed() {
  const all = useAllPosts();
  return useMemo(() => all.filter((p) => p.inFeed !== false), [all]);
}

export function useStoryPosts(storyId) {
  const all = useAllPosts();
  return useMemo(() => {
    const list = all.filter((p) => (storyId === NIBIRU.id ? p.user.official : p.areaId === storyId));
    return [...list.filter((p) => p.type === 'live'), ...list.filter((p) => p.type !== 'live')];
  }, [all, storyId]);
}

export function useStories() {
  const all = useAllPosts();
  const areas = useAreas();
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
    const venues = areas
      .map((a) => story(a.id, a.name, all.filter((p) => p.areaId === a.id), a.cover))
      .filter((s) => s.latestId);
    const official = story(NIBIRU.id, NIBIRU.name, all.filter((p) => p.user.official));
    return [official, ...venues.filter((s) => s.unseen), ...venues.filter((s) => !s.unseen)];
  }, [all, areas, seen]);
}

export function useComments(postId) {
  const { comments } = useAppState();
  return comments[postId] ?? [];
}

// Notifications for the signed-in user, newest first:
// { items: [{ id, type, text, time, read, postId, venueId, actor }], unread, markAllRead }
export function useNotifications() {
  const { notifications, unreadCount, markNotificationsRead } = useAppState();
  return { items: notifications, unread: unreadCount, markAllRead: markNotificationsRead };
}

// Follow state for one user: { following, toggle }.
export function useFollow(userId) {
  const { following, follow, unfollow } = useAppState();
  const on = !!following[userId];
  return { following: on, toggle: () => (on ? unfollow(userId) : follow(userId)) };
}

// Saved posts, in feed order.
export function useSavedPosts() {
  const all = useAllPosts();
  const { saved } = useAppState();
  return useMemo(() => all.filter((p) => saved[p.id]), [all, saved]);
}
