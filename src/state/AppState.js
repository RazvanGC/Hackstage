import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState as NativeAppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AREAS, FOOD, INITIAL_COMMENTS, INITIAL_POSTS, ME, setLivePlaces } from '../data/mock';
import { setGeofencesFromVenues } from '../data/geo';
import { isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import * as db from '../services/db';
import { listenForNotificationTaps, registerForPush } from '../services/push';
import { initialJourney } from '../journey/journey';
import { initialOrganizer } from '../organizer/panel';
import { INCIDENTS } from '../data/organizer';
import { forecastHistories, simulatedHistories } from '../ml/localData';

// App-wide state. Same context value either way, so screens don't care where
// the data comes from:
//   - Supabase configured (.env.local): posts, comments, likes, saves, follows,
//     notifications, venues with live crowd; changes arrive through Realtime.
//   - Not configured: the in-memory mock draft (resets on reload).
//
// Shared keys: posts, addPost, comments, addComment, liked, like, toggleLike,
// saved, toggleSave, likedComments, toggleCommentLike, seen, markStageSeen,
// journey, setJourney („Seara ta”, see src/journey/useJourney.js),
// organizer, setOrganizer (organizer panel, see useOrganizer in src/data/hooks.js).
// Supabase adds: me, areas, food, recommendations, notifications, unreadCount,
// markNotificationsRead, following, follow, unfollow, updateProfile, refresh, error.
const AppState = createContext(null);

const FEED_REFRESH_MS = 60_000; // also keeps "acum 4 min" labels fresh
const VENUES_REFRESH_MS = 60_000; // crowd: the view is live, snapshots every 10 min
const SEEN_KEY = 'nibiru.storiesSeen.v1';

// Demo: where Supabase has no recent measurement for a place, show the simulated evening
// instead of „Indisponibil” (the real reading wins as soon as one exists).
let demoReadings = null;
const demoCrowd = () => (demoReadings ??= forecastHistories(simulatedHistories('balanced')));

// Demo content that is always there (also for a signed-in account): the stories and feed posts
// of every stage and restaurant, with their comments. Real posts from Supabase sit on top.
// Likes, saves and comments on demo posts stay on the phone (there is no row to write to).
const DEMO_POST_IDS = new Set(INITIAL_POSTS.map((post) => post.id));
const DEMO_COMMENT_IDS = new Set(Object.values(INITIAL_COMMENTS).flat().map((comment) => comment.id));
const localComment = (id) => DEMO_COMMENT_IDS.has(id) || String(id).startsWith('demo-');

const flip = (setter, key, on) => setter((prev) => ({ ...prev, [key]: on }));

// Story bubbles already watched: per phone, survives restarts.
function useSeen() {
  const [seen, setSeen] = useState({});
  const loaded = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY)
      .then((raw) => raw && setSeen((prev) => ({ ...JSON.parse(raw), ...prev })))
      .catch(() => {})
      .finally(() => (loaded.current = true));
  }, []);
  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seen)).catch(() => {});
  }, [seen]);
  const markStageSeen = useCallback((storyId, postId) => {
    setSeen((prev) => (prev[storyId] === postId ? prev : { ...prev, [storyId]: postId }));
  }, []);
  return { seen, markStageSeen };
}

// ---- Supabase ------------------------------------------------------------------
function useRemoteState() {
  const { user } = useAuth();
  const uid = user && !user.demo ? user.id : null;

  const [posts, setPosts] = useState([]);
  const [comments, setComments] = useState({});
  const [liked, setLiked] = useState({});
  const [saved, setSaved] = useState({});
  const [likedComments, setLikedComments] = useState({});
  const [me, setMe] = useState(null);
  const [places, setPlaces] = useState({ areas: null, food: null });
  const [crowdReadings, setCrowdReadings] = useState({});
  const [recommendations, setRecommendations] = useState(null);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS); // until the account has its own
  const [demoComments, setDemoComments] = useState(INITIAL_COMMENTS);
  const [following, setFollowing] = useState({});
  const [error, setError] = useState(null);
  const { seen, markStageSeen } = useSeen();
  const meRef = useRef(null);
  useEffect(() => {
    meRef.current = me;
  }, [me]);

  // ---- loaders
  const loadFeed = useCallback(async () => {
    if (!uid) return;
    try {
      const f = await db.fetchFeed(uid);
      setPosts(f.posts);
      setComments(f.comments);
      // keep what was tapped on the demo posts (they have no rows in Supabase)
      const keepDemo = (ids, isDemo) => (prev) => ({ ...Object.fromEntries(Object.entries(prev).filter(([id]) => isDemo(id))), ...ids });
      setLiked(keepDemo(f.liked, (id) => DEMO_POST_IDS.has(id)));
      setSaved(keepDemo(f.saved, (id) => DEMO_POST_IDS.has(id)));
      setLikedComments(keepDemo(f.likedComments, localComment));
      setError(null);
    } catch (e) {
      console.warn('[app] feed:', e.message);
      setError(e.message);
    }
  }, [uid]);

  const loadPlaces = useCallback(async () => {
    try {
      const [venueData, readings] = await Promise.all([
        db.fetchVenues(),
        db.fetchCrowdReadings().catch((e) => {
          console.warn('[app] crowd readings:', e.message);
          return {};
        }),
      ]);
      const { rows, stats } = venueData;
      if (!rows.length) throw new Error('No active venues returned');
      const merged = db.mergePlaces(rows, stats);
      const demo = demoCrowd();
      const withCrowd = (place) => ({ ...place, ...(readings[place.id] ?? demo[place.id] ?? { crowd: null, forecast: {} }) });
      merged.areas = merged.areas.map(withCrowd);
      merged.food = merged.food.map(withCrowd);
      setLivePlaces(merged);
      setGeofencesFromVenues(rows);
      setPlaces(merged);
      setCrowdReadings({ ...demo, ...readings });
    } catch (e) {
      console.warn('[app] venues:', e.message);
      // No venues from Supabase: keep what we had (or the demo places), on the simulated evening.
      const demo = demoCrowd();
      setPlaces((previous) => {
        const simulated = (list, fallback) => (list ?? fallback).map((place) => ({ ...place, crowd: null, forecast: {}, ...demo[place.id] }));
        const next = { areas: simulated(previous.areas, AREAS), food: simulated(previous.food, FOOD) };
        setLivePlaces(next);
        return next;
      });
      setCrowdReadings(demo);
    }
  }, []);

  const loadMe = useCallback(async () => {
    if (!uid) return;
    try {
      const [profile, follows, recs] = await Promise.all([
        db.fetchMe(uid),
        db.fetchFollowing(uid),
        db.fetchRecommendations(uid).catch(() => null),
      ]);
      setMe(profile);
      setFollowing(follows);
      setRecommendations(recs);
    } catch (e) {
      console.warn('[app] profile:', e.message);
    }
  }, [uid]);

  const loadNotifications = useCallback(async () => {
    if (!uid) return;
    try {
      const rows = await db.fetchNotifications(uid);
      if (rows.length) setNotifications(rows); // otherwise the demo ones stay
    } catch (e) {
      console.warn('[app] notifications:', e.message);
    }
  }, [uid]);

  // ---- lifecycle: load on login, poll, realtime, push. (On logout the provider
  // remounts with an empty state: see AppStateProvider's key.)
  useEffect(() => {
    if (!uid) return undefined;
    Promise.resolve().then(() => Promise.all([loadFeed(), loadMe(), loadNotifications()]));

    let timer = null;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(loadFeed, 800); // a burst of likes → one reload
    };
    const unsubscribe = db.subscribeChanges(uid, { onFeed: soon, onNotification: loadNotifications });
    const poll = setInterval(loadFeed, FEED_REFRESH_MS);

    registerForPush();
    const stopTaps = listenForNotificationTaps();
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      unsubscribe();
      stopTaps();
    };
  }, [uid, loadFeed, loadMe, loadNotifications]);

  useEffect(() => {
    Promise.resolve().then(loadPlaces);
    const poll = setInterval(loadPlaces, VENUES_REFRESH_MS);
    const listener = NativeAppState.addEventListener('change', (state) => {
      if (state === 'active') loadPlaces();
    });
    return () => {
      clearInterval(poll);
      listener.remove();
    };
  }, [loadPlaces]);

  // ---- actions (optimistic: UI first, database second, undo on failure)
  const optimistic = useCallback(
    (setter, key, on, write) => {
      flip(setter, key, on);
      write().catch((e) => {
        console.warn('[app]', e.message);
        flip(setter, key, !on);
      });
    },
    []
  );

  const toggleLike = useCallback(
    (postId) =>
      DEMO_POST_IDS.has(postId)
        ? flip(setLiked, postId, !liked[postId])
        : optimistic(setLiked, postId, !liked[postId], () => db.setLike(postId, !liked[postId], uid)),
    [liked, uid, optimistic]
  );
  // Double-tap only ever likes, never unlikes (same as Instagram).
  const like = useCallback(
    (postId) =>
      !liked[postId] &&
      (DEMO_POST_IDS.has(postId) ? flip(setLiked, postId, true) : optimistic(setLiked, postId, true, () => db.setLike(postId, true, uid))),
    [liked, uid, optimistic]
  );
  const toggleSave = useCallback(
    (postId) =>
      DEMO_POST_IDS.has(postId)
        ? flip(setSaved, postId, !saved[postId])
        : optimistic(setSaved, postId, !saved[postId], () => db.setSave(postId, !saved[postId], uid)),
    [saved, uid, optimistic]
  );
  const toggleCommentLike = useCallback(
    (commentId) =>
      localComment(commentId)
        ? flip(setLikedComments, commentId, !likedComments[commentId])
        : optimistic(setLikedComments, commentId, !likedComments[commentId], () =>
            db.setCommentLike(commentId, !likedComments[commentId], uid)
          ),
    [likedComments, uid, optimistic]
  );

  const addComment = useCallback(async (postId, text) => {
    const m = meRef.current;
    const author = m ? { id: m.id, name: m.name, handle: m.handle, avatar: m.avatar } : { id: 'me', name: '', handle: '', avatar: null };
    if (DEMO_POST_IDS.has(postId)) {
      const comment = { id: `demo-${Date.now()}`, user: author, text, time: 'acum', likes: 0 };
      setDemoComments((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), comment] }));
      return;
    }
    const temp = {
      id: `tmp-${Date.now()}`,
      user: m ? { id: m.id, name: m.name, handle: m.handle, avatar: m.avatar } : { id: 'me', name: '', handle: '', avatar: null },
      text,
      time: 'acum',
      likes: 0,
    };
    setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), temp] }));
    try {
      const real = await db.insertComment(postId, text);
      setComments((prev) => ({ ...prev, [postId]: (prev[postId] ?? []).map((c) => (c.id === temp.id ? real : c)) }));
    } catch (e) {
      console.warn('[app] comment:', e.message);
      setComments((prev) => ({ ...prev, [postId]: (prev[postId] ?? []).filter((c) => c.id !== temp.id) }));
    }
  }, []);

  const addPost = useCallback(
    async (payload) => {
      try {
        await db.createPost(uid, payload);
        await loadFeed();
      } catch (e) {
        console.warn('[app] post:', e.message);
        throw e;
      }
    },
    [uid, loadFeed]
  );

  const follow = useCallback(
    (targetId) => optimistic(setFollowing, targetId, true, () => db.setFollow(targetId, true, uid)),
    [uid, optimistic]
  );
  const unfollow = useCallback(
    (targetId) => optimistic(setFollowing, targetId, false, () => db.setFollow(targetId, false, uid)),
    [uid, optimistic]
  );

  const markNotificationsRead = useCallback(async () => {
    if (!uid) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    db.markNotificationsRead(uid).catch((e) => console.warn('[app]', e.message));
  }, [uid]);

  const updateProfile = useCallback(
    async (patch) => {
      await db.updateProfile(uid, patch);
      await loadMe();
    },
    [uid, loadMe]
  );

  const refresh = useCallback(
    () => Promise.all([loadFeed(), loadPlaces(), loadMe(), loadNotifications()]),
    [loadFeed, loadPlaces, loadMe, loadNotifications]
  );

  // Local-only notification (e.g. a crowd alert computed on the phone).
  const addNotification = useCallback((notif) => {
    setNotifications((prev) => [{ time: 'acum', ...notif, id: `local-${Date.now()}`, read: false }, ...prev]);
  }, []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const allPosts = useMemo(() => [...posts, ...INITIAL_POSTS], [posts]);
  const allComments = useMemo(() => ({ ...demoComments, ...comments }), [demoComments, comments]);

  return useMemo(
    () => ({
      posts: allPosts,
      addPost,
      comments: allComments,
      addComment,
      liked,
      like,
      toggleLike,
      saved,
      toggleSave,
      likedComments,
      toggleCommentLike,
      seen,
      markStageSeen,
      me,
      areas: places.areas,
      food: places.food,
      crowdReadings,
      recommendations,
      notifications,
      unreadCount,
      markNotificationsRead,
      markAllNotificationsRead: markNotificationsRead,
      addNotification,
      following,
      follow,
      unfollow,
      updateProfile,
      refresh,
      error,
    }),
    [
      allPosts, addPost, allComments, addComment, liked, like, toggleLike, saved, toggleSave, likedComments,
      toggleCommentLike, seen, markStageSeen, me, places, crowdReadings, recommendations, notifications, unreadCount,
      markNotificationsRead, addNotification, following, follow, unfollow, updateProfile, refresh, error,
    ]
  );
}

// ---- mock (no Supabase) ----------------------------------------------------------
const mockMe = { id: ME.id, name: ME.name, handle: ME.handle, avatar: ME.avatar };
const toggleKey = (setter) => (key) => setter((prev) => ({ ...prev, [key]: !prev[key] }));

// Demo notifications for the mock mode (shape used by src/app/notifications.js).
const DEMO_NOTIFICATIONS = [
  {
    id: 'n1',
    type: 'concert_reminder',
    title: 'Concert în curând',
    body: 'Luis Gabriel începe la 23:30 la Berăria Nibiru.',
    read: false,
    time: 'acum 2 min',
    data: { areaId: 'beraria' },
  },
  {
    id: 'n2',
    type: 'crowd_alert',
    title: 'Promenada se aglomerează',
    body: 'Lumea vine spre Center Stage pentru Irina Rimes. Mergi acum sau mai târziu.',
    read: false,
    time: 'acum 7 min',
    data: { areaId: 'promenada' },
  },
  {
    id: 'n3',
    type: 'comment_reply',
    title: 'Andreea M. a comentat',
    body: '"Super fain, și eu am văzut!"',
    read: true,
    time: 'acum 23 min',
    data: { postId: 'p2' },
  },
];

function useLocalState() {
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [liked, setLiked] = useState({});
  const [saved, setSaved] = useState({});
  const [likedComments, setLikedComments] = useState({});
  const [following, setFollowing] = useState({});
  const { seen, markStageSeen } = useSeen();

  const addPost = useCallback(({ media, type, duration, areaId, caption }) => {
    setPosts((prev) => [
      { id: String(Date.now()), user: mockMe, areaId, time: 'acum', type, duration, media, caption, likes: 0 },
      ...prev,
    ]);
  }, []);
  const toggleLike = useMemo(() => toggleKey(setLiked), []);
  const toggleSave = useMemo(() => toggleKey(setSaved), []);
  const toggleCommentLike = useMemo(() => toggleKey(setLikedComments), []);
  const like = useCallback((postId) => setLiked((prev) => (prev[postId] ? prev : { ...prev, [postId]: true })), []);
  const addComment = useCallback((postId, text) => {
    const comment = { id: `c${Date.now()}`, user: mockMe, text, time: 'acum', likes: 0 };
    setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), comment] }));
  }, []);
  const follow = useCallback((id) => flip(setFollowing, id, true), []);
  const unfollow = useCallback((id) => flip(setFollowing, id, false), []);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const markNotificationsRead = useCallback(() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))), []);
  const addNotification = useCallback((notif) => {
    setNotifications((prev) => [{ time: 'acum', ...notif, id: String(Date.now()), read: false }, ...prev]);
  }, []);
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  return useMemo(
    () => ({
      posts,
      addPost,
      comments,
      addComment,
      liked,
      like,
      toggleLike,
      saved,
      toggleSave,
      likedComments,
      toggleCommentLike,
      seen,
      markStageSeen,
      me: null,
      areas: null,
      food: null,
      recommendations: null,
      notifications,
      unreadCount,
      markNotificationsRead,
      markAllNotificationsRead: markNotificationsRead,
      addNotification,
      following,
      follow,
      unfollow,
      updateProfile: async () => {},
      refresh: async () => {},
      error: null,
    }),
    [posts, addPost, comments, addComment, liked, like, toggleLike, saved, toggleSave, likedComments, toggleCommentLike,
     seen, markStageSeen, notifications, unreadCount, markNotificationsRead, addNotification, following, follow, unfollow]
  );
}

// Local ML (Adriana, src/ml): simulated crowd scenario, forecasts and the
// preferences for the recommendations. Used when Supabase isn't configured
// (see useAreas / useRecommendations in src/data/hooks.js).
function useLocalForecasts(remote) {
  const [scenario, setScenario] = useState('balanced');
  const [genres, setGenres] = useState([]);
  const [activities, setActivities] = useState([]);
  const [avoidCrowded, setAvoidCrowded] = useState(false);
  const [horizon, setHorizon] = useState(30);
  const [histories, setHistories] = useState(() => simulatedHistories('balanced'));
  const selectScenario = useCallback((next) => {
    setHistories(simulatedHistories(next));
    setScenario(next);
  }, []);
  const forecasts = useMemo(() => {
    const next = forecastHistories(histories);
    // One crowd value on every screen: stories, feed tags and previews look a place up by id
    // (placeById in mock.js), so they must see the same forecast as Zone, Home and „Seara ta”.
    if (!remote) {
      const withCrowd = (place) => ({ ...place, ...next[place.id] });
      setLivePlaces({ areas: AREAS.map(withCrowd), food: FOOD.map(withCrowd) });
    }
    return next;
  }, [histories, remote]);
  return useMemo(
    () => ({
      scenario, setScenario: selectScenario, genres, setGenres, activities, setActivities,
      avoidCrowded, setAvoidCrowded, horizon, setHorizon, histories, setHistories, forecasts,
    }),
    [scenario, selectScenario, genres, activities, avoidCrowded, horizon, histories, forecasts]
  );
}

// Two data sources, one provider each (so hook order is stable):
//   remote: Supabase, for a signed-in account;
//   local:  the mock data, when Supabase isn't configured AND for the local demo user
//           (user.demo) — the demo must stay full even when the real backend is still empty.
function RemoteProvider({ children }) {
  return <Provider base={useRemoteState()} remote>{children}</Provider>;
}
function LocalProvider({ children }) {
  return <Provider base={useLocalState()} remote={false}>{children}</Provider>;
}

function Provider({ base, remote, children }) {
  // „Seara ta”: the same for both sources; changed only through
  // src/journey/useJourney.js (journeys tables later).
  const [journey, setJourney] = useState(() => initialJourney());
  // Organizer panel (web): ticket states, messages to a zone, incidents.
  // In memory for now; Supabase later (docs/HANDOFF.md, pasul 9).
  const [organizer, setOrganizer] = useState(() => initialOrganizer({ incidents: INCIDENTS }));
  const ml = useLocalForecasts(remote);
  const value = useMemo(
    () => ({ ...base, ...ml, remote, journey, setJourney, organizer, setOrganizer }),
    [base, ml, remote, journey, organizer]
  );
  return <AppState.Provider value={value}>{children}</AppState.Provider>;
}

// Keyed by user: signing out or switching accounts starts from a clean state.
export function AppStateProvider({ children }) {
  const { user } = useAuth();
  const Source = isSupabaseConfigured && !user?.demo ? RemoteProvider : LocalProvider;
  return <Source key={user?.id ?? 'signed-out'}>{children}</Source>;
}

export const useAppState = () => useContext(AppState);
