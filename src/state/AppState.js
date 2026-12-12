import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { FESTIVAL, INITIAL_POSTS, ME } from '../data/mock';

// In-memory app state for the draft (resets on reload). Replaced by Supabase later.
const AppState = createContext(null);

export function AppStateProvider({ children }) {
  const [posts, setPosts] = useState(INITIAL_POSTS);

  const addPost = useCallback(({ media, type, duration, areaId, caption }) => {
    setPosts((prev) => [
      {
        id: String(Date.now()),
        user: { name: ME.name, handle: ME.handle, avatar: ME.avatar },
        areaId,
        festival: FESTIVAL,
        time: 'acum',
        type,
        duration,
        media,
        caption,
        likes: 0,
        comments: 0,
      },
      ...prev,
    ]);
  }, []);

  // Last post seen per stage (story rings turn grey once you're up to date).
  const [seen, setSeen] = useState({});
  const markStageSeen = useCallback((areaId, postId) => {
    setSeen((prev) => (prev[areaId] === postId ? prev : { ...prev, [areaId]: postId }));
  }, []);

  const value = useMemo(
    () => ({ posts, addPost, seen, markStageSeen }),
    [posts, addPost, seen, markStageSeen]
  );
  return <AppState.Provider value={value}>{children}</AppState.Provider>;
}

export const useAppState = () => useContext(AppState);
