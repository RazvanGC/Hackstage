// Shared Supabase client. Configure it in .env.local (see .env.example):
//   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
//   EXPO_PUBLIC_SUPABASE_KEY=<publishable / anon key>
// Without them `supabase` is null and the app keeps running on mock data.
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

// Pings and uploads need a user for RLS. Until the Account screen has real
// login we fall back to an anonymous Supabase user (enable "Anonymous sign-ins"
// in Authentication → Providers). A later real login replaces this session.
let pending = null;
export async function ensureSession() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  if (!pending) {
    pending = supabase.auth
      .signInAnonymously()
      .then(({ data: d, error }) => {
        if (error) {
          console.warn('[supabase] anonymous sign-in failed:', error.message);
          return null;
        }
        return d.session;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

export const publicUrl = (bucket, path) =>
  supabase && path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;
