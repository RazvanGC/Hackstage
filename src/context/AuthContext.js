import { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { registerForPushNotifications } from '../services/notifications';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = se încarcă

  useEffect(() => {
    if (!supabase) {
      setUser(null);
      return;
    }

    // Preia sesiunea existentă (AsyncStorage) fără să aștepte network.
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    // Ascultă schimbările de sesiune (login, logout, token refresh).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      // Înregistrează token-ul push la fiecare login nou (nu la refresh de token).
      if ((event === 'SIGNED_IN' || event === 'USER_UPDATED') && u && Platform.OS !== 'web') {
        registerForPushNotifications(u.id).catch(() => {});
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={{ user }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
