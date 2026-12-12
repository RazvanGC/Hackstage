import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { INITIAL_COMMENTS, INITIAL_POSTS, ME } from '../data/mock';
import { useAuth } from '../context/AuthContext';

// In-memory app state for the draft (resets on reload). Replaced by Supabase later:
// every setter below maps to one insert/delete (likes, saves, comments tables).
const AppState = createContext(null);

const toggleKey = (setter) => (key) => setter((prev) => ({ ...prev, [key]: !prev[key] }));

const DEMO_NOTIFICATIONS = [
  {
    id: 'n1',
    type: 'concert_reminder',
    title: 'Concert în 15 minute! 🎵',
    body: 'Pulse Theory începe la 19:30 la Beraria.',
    read: false,
    time: 'acum 2 min',
    data: { areaId: 'beraria' },
  },
  {
    id: 'n2',
    type: 'crowd_alert',
    title: 'Promenada se aglomerează! ⚠️',
    body: 'Crowd-ul a depășit 80%. Mergi acum sau mai târziu.',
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

export function AppStateProvider({ children }) {
  const { user } = useAuth();

  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [liked, setLiked] = useState({});
  const [saved, setSaved] = useState({});
  const [likedComments, setLikedComments] = useState({});
  const [seen, setSeen] = useState({});
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);

  // Build the user object for new posts from authenticated Supabase user or fall back to ME.
  const meObj = useMemo(() => {
    if (!user) return { id: ME.id, name: ME.name, handle: ME.handle, avatar: ME.avatar };
    const displayName = user.user_metadata?.display_name || user.email.split('@')[0];
    return {
      id: user.id,
      name: displayName,
      handle: `@${displayName.toLowerCase().replace(/\s+/g, '')}`,
      avatar: user.user_metadata?.avatar_url || `https://i.pravatar.cc/150?u=${user.id}`,
    };
  }, [user]);

  const addPost = useCallback(
    ({ media, type, duration, areaId, caption }) => {
      setPosts((prev) => [
        { id: String(Date.now()), user: meObj, areaId, time: 'acum', type, duration, media, caption, likes: 0 },
        ...prev,
      ]);
    },
    [meObj]
  );

  const toggleLike = useMemo(() => toggleKey(setLiked), []);
  const toggleSave = useMemo(() => toggleKey(setSaved), []);
  const toggleCommentLike = useMemo(() => toggleKey(setLikedComments), []);
  const like = useCallback((postId) => setLiked((prev) => (prev[postId] ? prev : { ...prev, [postId]: true })), []);

  const addComment = useCallback((postId, text) => {
    const comment = { id: `c${Date.now()}`, user: meObj, text, time: 'acum', likes: 0 };
    setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), comment] }));
  }, [meObj]);

  const markStageSeen = useCallback((storyId, postId) => {
    setSeen((prev) => (prev[storyId] === postId ? prev : { ...prev, [storyId]: postId }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const addNotification = useCallback((notif) => {
    setNotifications((prev) => [{ ...notif, id: String(Date.now()), read: false }, ...prev]);
  }, []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value = useMemo(
    () => ({
      posts, addPost,
      comments, addComment,
      liked, like, toggleLike,
      saved, toggleSave,
      likedComments, toggleCommentLike,
      seen, markStageSeen,
      notifications, addNotification, markAllNotificationsRead, unreadCount,
    }),
    [posts, addPost, comments, addComment, liked, like, toggleLike, saved, toggleSave,
     likedComments, toggleCommentLike, seen, markStageSeen,
     notifications, addNotification, markAllNotificationsRead, unreadCount]
  );

  return <AppState.Provider value={value}>{children}</AppState.Provider>;
}

export const useAppState = () => useContext(AppState);
