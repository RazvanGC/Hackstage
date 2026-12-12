import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { INITIAL_COMMENTS, INITIAL_POSTS, ME } from '../data/mock';
import { forecastHistories, simulatedHistories } from '../ml/localData';

// In-memory app state for the draft (resets on reload). Replaced by Supabase later:
// every setter below maps to one insert/delete (likes, saves, comments tables).
const AppState = createContext(null);

const me = { id: ME.id, name: ME.name, handle: ME.handle, avatar: ME.avatar };
const toggleKey = (setter) => (key) => setter((prev) => ({ ...prev, [key]: !prev[key] }));

export function AppStateProvider({ children }) {
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [liked, setLiked] = useState({}); // postId → bool
  const [saved, setSaved] = useState({}); // postId → bool
  const [likedComments, setLikedComments] = useState({}); // commentId → bool
  const [seen, setSeen] = useState({}); // story id → last post id seen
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
  const forecasts = useMemo(() => forecastHistories(histories), [histories]);

  const addPost = useCallback(({ media, type, duration, areaId, caption }) => {
    setPosts((prev) => [
      { id: String(Date.now()), user: me, areaId, time: 'acum', type, duration, media, caption, likes: 0 },
      ...prev,
    ]);
  }, []);

  const toggleLike = useMemo(() => toggleKey(setLiked), []);
  const toggleSave = useMemo(() => toggleKey(setSaved), []);
  const toggleCommentLike = useMemo(() => toggleKey(setLikedComments), []);
  // Double-tap only ever likes, never unlikes (same as Instagram).
  const like = useCallback((postId) => setLiked((prev) => (prev[postId] ? prev : { ...prev, [postId]: true })), []);

  const addComment = useCallback((postId, text) => {
    const comment = { id: `c${Date.now()}`, user: me, text, time: 'acum', likes: 0 };
    setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), comment] }));
  }, []);

  const markStageSeen = useCallback((storyId, postId) => {
    setSeen((prev) => (prev[storyId] === postId ? prev : { ...prev, [storyId]: postId }));
  }, []);

  const value = useMemo(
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
      scenario, setScenario: selectScenario, genres, setGenres, activities, setActivities,
      avoidCrowded, setAvoidCrowded, horizon, setHorizon, histories, setHistories, forecasts,
    }),
    [posts, addPost, comments, addComment, liked, like, toggleLike, saved, toggleSave, likedComments, toggleCommentLike, seen, markStageSeen, scenario, selectScenario, genres, activities, avoidCrowded, horizon, histories, forecasts]
  );
  return <AppState.Provider value={value}>{children}</AppState.Provider>;
}

export const useAppState = () => useContext(AppState);
