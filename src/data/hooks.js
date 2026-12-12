// Data access for screens. Reads src/state/AppState.js, which is backed by
// Supabase when configured (.env.local) and by mock.js otherwise. Return
// shapes are the same either way, so screens never need to know.
import { useMemo, useSyncExternalStore } from 'react';
import { useProfile } from '../state/ProfileState';
import { useAppState } from '../state/AppState';
import { useAuth } from '../context/AuthContext';
import { timeAgo, usePreviews } from '../services/previews';
import { AREAS, EVENTS, FESTIVALS, FOOD, LIVES, ME, NIBIRU, SPOTS, ZONES, areaById } from './mock';
import { AGE_RULES, DEMO, FOOD_IDS, PLACE_INFO, SCHEDULE } from './schedule';
import { CAPACITY, geofenceById } from './geo';
import { makeCrowdAt, makeWaitAt, makeWalkMin } from './timing';
import { makeMapWalkMin } from '../features/map/integration/journeyBridge';
import { modelLocations } from '../ml/localData';
import { buildIndex, search } from '../lib/search';
import { groupFeed } from '../lib/feed';
import { useGoingPosts } from '../state/goingPosts';
import { useBirthYear } from '../journey/useBirthYear';
import { ageOf } from '../journey/score';
import * as O from '../organizer/panel';
import { toMin } from '../lib/clock';
import { personalizedRecommendations } from '../ml/personalized';
import { activities as festivalActivities } from './activities';

// { id, name, firstName, handle, avatar, tastes } (+ followers / following from Supabase).
// Supabase profile first; until it loads, built from the signed-in account; else the demo ME.
export function useMe() {
  const { me } = useAppState();
  const { user } = useAuth();
  return useMemo(() => {
    if (me) return me;
    if (!user || (user.demo && !user.local)) return ME; // a local account has its own name
    const displayName = user.displayName || user.email.split('@')[0];
    return {
      ...ME,
      birthYear: null, // not the demo's: asked at check-in (Journey), later from the profile
      id: user.id,
      name: displayName,
      firstName: displayName.split(' ')[0],
      handle: `@${displayName.toLowerCase().replace(/\s+/g, '')}`,
      avatar: user.user_metadata?.avatar_url || `https://i.pravatar.cc/150?u=${user.id}`,
    };
  }, [me, user]);
}

// true = the data comes from Supabase (a signed-in account); false = mock data
// (Supabase not configured, or the local demo user). Screens use it for the „Date simulate” notes.
export const useRemote = () => useAppState().remote;

// All venues with live crowd + forecast: crowd[] (last value = now), forecast { 30, 60 }.
// Supabase (live) when configured; otherwise the mock venues with the local
// ML forecast (Adriana, src/ml).
export function useAreas() {
  const { areas, forecasts, remote } = useAppState();
  return useMemo(() => remote ? (areas ?? []) : AREAS.map((area) => ({ ...area, ...forecasts[area.id] })), [areas, forecasts, remote]);
}

// Food & drinks, shortest line first.
export function useFood() {
  const { food, forecasts, remote } = useAppState();
  return useMemo(
    () => [...(remote ? (food ?? []) : FOOD.map((f) => ({ ...f, ...forecasts[f.id] })))].sort((a, b) => a.wait - b.wait),
    [food, forecasts, remote]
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
// Places, hours and positions are static for the demo (the mock venues); the
// crowd follows useAreas / useFood (local ML without Supabase, live with it).
// See src/data/schedule.js and src/data/timing.js.

// Every place the planner can send you: venues + food spots, with hours and
// minAge. type: 'venue' | 'food' (FOOD already uses `kind` for the cuisine).
const PLACES = [
  ...AREAS.map((a) => ({ ...a, type: 'venue' })),
  ...FOOD.map((f) => ({ ...f, type: 'food' })),
].map((p) => ({ ...p, ...PLACE_INFO[p.id] }));

// Demo clock: starts at 22:15 when the app opens and runs in real time.
// TODO: the real clock (minutes from midnight of the festival day) in production.
const APP_START = Date.now();
let demoShift = 0;
const shiftListeners = new Set();
const minuteNow = () => DEMO.now + demoShift + Math.floor((Date.now() - APP_START) / 60000);

// Development only (long press on „Seara ta”): moves the demo clock forward,
// to see the late replanning without waiting.
export function advanceDemoClock(min) {
  demoShift += min;
  shiftListeners.forEach((listener) => listener());
}

// Minutes the demo clock was moved forward; changes when it moves.
export const useDemoShift = () =>
  useSyncExternalStore(
    (listener) => {
      shiftListeners.add(listener);
      return () => shiftListeners.delete(listener);
    },
    () => demoShift
  );

// The gate is a place too: the evening starts there.
const WALK_PLACES = [...PLACES, ...ZONES];
// Walking times on the map's real path network (Razvan, features/map/integration/journeyBridge.js);
// the straight-line estimate stays as the fallback for a place the map doesn't have.
const walkMin = makeMapWalkMin(makeWalkMin(WALK_PLACES));
const live = (p) =>
  p ? Object.fromEntries(['crowd', 'forecast', 'wait'].filter((k) => p[k] != null).map((k) => [k, p[k]])) : {};

// Tonight's activities: concerts, shows, rides, museum, food. Ticket states
// as the organizer set them (organizer panel), so a concert marked sold out
// isn't proposed any more.
export function useSchedule() {
  const { organizer } = useAppState();
  return useMemo(() => O.withTickets(SCHEDULE, organizer.tickets), [organizer.tickets]);
}

export const usePlaces = () => PLACES;

// Age groups, alcohol age, per-group end of evening and preference weights.
export const useAgeRules = () => AGE_RULES;

// { now, year, minuteNow(), walkMin(a, b), crowdAt(placeId, minute), waitAt(placeId, minute) }
// `now` is when the forecasts were made (22:15), in minutes from midnight.
// minuteNow() is the clock: call it in event handlers and effects, not while rendering.
// crowdAt / waitAt change with the crowd data (e.g. Zone → „Aglomerat”).
export function useTiming() {
  const areas = useAreas();
  const food = useFood();
  return useMemo(() => {
    const byId = new Map([...areas, ...food].map((p) => [p.id, p]));
    const places = WALK_PLACES.map((p) => ({ ...p, ...live(byId.get(p.id)) }));
    const crowdAt = makeCrowdAt(places, DEMO.now);
    return { now: DEMO.now, year: DEMO.year, minuteNow, walkMin, crowdAt, waitAt: makeWaitAt(places, crowdAt, DEMO.now) };
  }, [areas, food]);
}

// Search on Home: artists, venues, tonight's events and festivals, food.
// [{ type: 'artist' | 'venue' | 'event' | 'food', items: [{ key, id, title, ref }] }]
// Age limits as in the planner: alcohol only from 18, unknown age sees only
// what has no limit.
export function useSearch(query) {
  const events = useEvents();
  const areas = useAreas();
  const food = useFood();
  const schedule = useSchedule();
  const me = useMe();
  const { birthYear } = useBirthYear(me.birthYear);
  const index = useMemo(
    () => buildIndex({ events, areas, food, schedule, festivals: FESTIVALS, places: PLACES, ageRules: AGE_RULES }),
    [events, areas, food, schedule]
  );
  const age = ageOf({ birthYear }, DEMO.year);
  return useMemo(() => search(index, query, { age }), [index, query, age]);
}

// ---- Organizer panel (web, src/app/organizer.js) ---------------------------------
// Ticket states, messages and incidents live in AppState for now. Supabase
// later (Marius): see docs/HANDOFF.md, pasul 9.

// Every place on the panel's map: venues, food spots and the gate, with the
// map x / y (390 × 540, ~metres), the radius that counts as inside and the
// estimated capacity (geo.js). type: 'venue' | 'food' | 'zone'
const MAP_PLACES = [
  ...AREAS.map((a) => ({ id: a.id, name: a.name, type: 'venue', x: a.x, y: a.y })),
  ...FOOD.map((f) => ({ id: f.id, name: f.name, type: 'food', x: f.x, y: f.y })),
  ...ZONES.map((z) => ({ id: z.id, name: z.name, type: 'zone', x: z.x, y: z.y })),
].map((p) => ({ ...p, radius: geofenceById(p.id)?.radiusM ?? 15, capacity: CAPACITY[p.id] ?? null }));

// { places, crowdAt, minuteNow, tickets, messages, incidents, setTicket, send, advanceIncident,
//   scenario, setScenario }
// tickets: tonight's activities that need their own ticket, with the current state.
// crowdAt(placeId, minute) → 0–1, minuteNow(): as in useTiming (only in handlers / effects).
// scenario: the simulated crowd of the local ML ('quiet' | 'balanced' | 'crowded', as in
// Zone); null with Supabase (live crowd).
export function useOrganizer() {
  const { organizer, setOrganizer, scenario, setScenario, remote } = useAppState();
  const schedule = useSchedule();
  const { crowdAt, minuteNow } = useTiming();
  return useMemo(
    () => ({
      places: MAP_PLACES,
      crowdAt,
      minuteNow,
      tickets: schedule.filter((a) => a.ticket?.required && a.start != null),
      messages: organizer.messages,
      incidents: O.sortIncidents(organizer.incidents),
      setTicket: (activityId, status) => setOrganizer((o) => O.setTicket(o, activityId, status)),
      // TODO: push to the phones in that zone (kaan), from Supabase (Marius).
      send: ({ zoneId, text }) => {
        const at = minuteNow();
        const reach = O.peopleIn(crowdAt(zoneId, at), CAPACITY[zoneId]);
        setOrganizer((o) => O.sendMessage(o, { id: `msg-${Date.now()}`, zoneId, text, at, reach }));
      },
      advanceIncident: (id) => setOrganizer((o) => O.advanceIncident(o, id)),
      scenario: remote ? null : scenario,
      setScenario,
    }),
    [organizer, setOrganizer, schedule, crowdAt, minuteNow, scenario, setScenario, remote]
  );
}

// How many people have each place in their route, per half hour, 20:00–02:00.
// MOCK until the journeys are in Supabase: SIMULATED visitors planned with the
// real planner (O.simulateVisitors), plus this phone's own route after check-in.
// Food spots are one row ('food').
// → { slots, rows: { [placeId | 'food']: counts[] }, total }
const SIMULATED = 500;
const LOAD = { from: toMin('20:00'), to: toMin('02:00'), slot: 30 };
const foodRow = (id) => (FOOD_IDS.includes(id) ? 'food' : id);

export function usePlannedLoad() {
  const { journey } = useAppState();
  const schedule = useSchedule();
  const timing = useTiming();
  const simulated = useMemo(
    () =>
      O.simulateVisitors(
        SIMULATED,
        {
          schedule,
          places: PLACES,
          ageRules: AGE_RULES,
          year: timing.year,
          walkMin: timing.walkMin,
          crowdAt: timing.crowdAt,
          waitAt: timing.waitAt,
        },
        { arrive: [toMin('19:30'), timing.now] }
      ),
    [schedule, timing]
  );
  return useMemo(() => {
    const own = journey.checkedInAt ? [journey.steps] : [];
    return O.plannedLoad([...simulated, ...own], { ...LOAD, group: foodRow });
  }, [simulated, journey]);
}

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

// The feed grouped by place (Home): the liveliest place first, its photos ranked by how fresh
// they are, their likes and how many people said „Vreau să merg” (src/lib/feed.js).
// → [{ placeId, place, posts, likes, going, people, score }]
export function useFeedGroups() {
  const feed = useFeed();
  const food = useFood();
  const { liked } = useAppState();
  const mine = useGoingPosts();
  return useMemo(() => {
    // Only the smaller places: food spots, bars, cafés and shops. The stages and attractions are
    // always the fullest and have the stories row to themselves.
    const places = new Map([...food, ...SPOTS].map((place) => [place.id, place]));
    const posts = feed
      .filter((post) => places.has(post.areaId))
      .map((post) => ({
        ...post,
        likes: post.likes + (liked[post.id] ? 1 : 0),
        going: (post.going ?? 0) + (mine[post.id] ? 1 : 0),
      }));
    const peopleAt = (id) => {
      const crowd = places.get(id)?.crowd?.at?.(-1);
      const capacity = places.get(id)?.capacity ?? CAPACITY[id];
      return Number.isFinite(crowd) && capacity ? crowd * capacity : null;
    };
    return groupFeed(posts, peopleAt).map((group) => ({ ...group, place: places.get(group.placeId) }));
  }, [feed, food, liked, mine]);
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
