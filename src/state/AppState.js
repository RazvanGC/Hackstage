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

  const value = useMemo(() => ({ posts, addPost }), [posts, addPost]);
  return <AppState.Provider value={value}>{children}</AppState.Provider>;
}

export const useAppState = () => useContext(AppState);
