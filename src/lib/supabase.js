// Shared Supabase client. Configure it in .env.local (see .env.example):
//   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
//   EXPO_PUBLIC_SUPABASE_KEY=<publishable / anon key>
// Authentication requires the project URL and publishable key.
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export const isSupabaseConfigured = !!supabase;

// Refresh the token only while the app is in the foreground (Supabase's RN advice).
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

// The signed-in user's session (login / register screens, Supabase Auth), or
// null before login. Pings and uploads wait in their queues until there is one.
// Anonymous sessions don't count: background work must never sign a user back
// in after logout.
export async function ensureSession() {
  if (!supabase) return null;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user && !session.user.is_anonymous ? session : null;
}

export async function currentUserId() {
  return (await ensureSession())?.user?.id ?? null;
}

export const publicUrl = (bucket, path) =>
  supabase && path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
