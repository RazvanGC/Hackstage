import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { localSession, localSignIn, localSignOut, localSignUp, onLocalAuthChange } from '../services/localAccounts';

// Auth through Supabase. `user` keeps the shape the screens already use:
//   undefined = still loading · null = signed out
//   { uid, id, email, displayName, user_metadata } = signed in
const AuthContext = createContext(null);

const toUser = (session) => {
  const u = session?.user;
  // Anonymous sessions are not an account (Alexia): treated as signed out.
  if (!u || u.is_anonymous) return null;
  const meta = u.user_metadata ?? {};
  return {
    uid: u.id,
    id: u.id,
    email: u.email,
    displayName: meta.display_name || meta.full_name || meta.name || null,
    user_metadata: meta,
    // 'organizer' opens the organizer panel. app_metadata is set only on the
    // server (Supabase dashboard / service role), so users can't give it to themselves.
    role: u.app_metadata?.role ?? null,
  };
};

// Local demo ("Continuă în modul demo local" on the login screen): opens the app on mock
// data with nothing synced (previews stay on the phone, no location pings, no account).
// Offered only in development, when Supabase is not configured (.env.local missing), or
// with EXPO_PUBLIC_DEMO_MODE=1 — a production build with Supabase always requires an account.
export const DEMO_AVAILABLE = !supabase || __DEV__ || process.env.EXPO_PUBLIC_DEMO_MODE === '1';
const DEMO_USER = { uid: 'demo', id: 'demo', email: 'demo@local', displayName: 'Demo', user_metadata: {}, role: null, demo: true };

// Without Supabase (.env.local missing) accounts live on the phone: register and login work,
// with a few ready-made test users (services/localAccounts.js). Nothing is synced.
export const LOCAL_AUTH = !supabase;

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(/** @type {ReturnType<typeof toUser> | undefined} */ (undefined));
  const [guestMode, setGuestMode] = useState(false);

  useEffect(() => {
    if (!supabase) {
      // Local accounts: the stored session first, then every login / logout.
      let live = true;
      const off = onLocalAuthChange((next) => {
        setAccount(next);
        if (next) setGuestMode(false);
      });
      localSession().then((next) => live && setAccount((current) => current ?? next));
      return () => {
        live = false;
        off();
      };
    }
    // INITIAL_SESSION restores the stored session through the same stream as logout.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = toUser(session);
      setAccount(next);
      if (next) setGuestMode(false); // a real account always replaces the demo
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const user = guestMode && DEMO_AVAILABLE && !account ? DEMO_USER : account;
  const value = {
    user,
    guest: !!user?.demo, // nothing synced: the local demo user or a local account (not "signed out")
    demoAvailable: DEMO_AVAILABLE,
    localAuth: LOCAL_AUTH,
    enterGuest: () => DEMO_AVAILABLE && setGuestMode(true),
    exitGuest: () => {
      setGuestMode(false);
      if (LOCAL_AUTH) localSignOut().catch(() => {});
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// ---- actions for the login / register / account screens -----------------------
// Errors are thrown with a `code` the screens turn into Romanian messages.
const fail = (error) => {
  throw Object.assign(new Error(error.message), {
    code: error.code ?? error.name,
    status: error.status,
  });
};

export async function signIn(email, password) {
  if (!supabase) return void (await localSignIn(email, password));
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail(error);
}

// Returns { needsConfirmation } when the project requires email confirmation.
export async function signUp(email, password, name) {
  if (!supabase) {
    await localSignUp(email, password, name);
    return { needsConfirmation: false };
  }
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: name ? { name, display_name: name } : {} } });
  if (error) fail(error);
  return { needsConfirmation: !data.session };
}

export async function signOut() {
  if (!supabase) return void (await localSignOut());
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) fail(error);
}

// Supabase Auth error codes → message for the user.
export function authErrorMessage(e) {
  const code = e?.code ?? '';
  if (code === 'missing_config') return 'Conexiunea la Supabase nu este configurată.';
  const msg = (e?.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || msg.includes('invalid login'))
    return LOCAL_AUTH
      ? 'Email sau parolă incorectă. Fără server, conturile sunt doar pe acest dispozitiv: creează unul sau alege un cont de test.'
      : 'Email sau parolă incorectă.';
  if (code === 'email_not_confirmed') return 'Confirmă-ți emailul (verifică inbox-ul), apoi intră în cont.';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered'))
    return 'Există deja un cont cu acest email.';
  if (code === 'weak_password') return 'Parola trebuie să aibă cel puțin 6 caractere.';
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'Email invalid.';
  if (code.startsWith('over_') || e?.status === 429) return 'Prea multe încercări. Mai încearcă mai târziu.';
  if (code === 'signup_disabled' || code === 'email_provider_disabled') return 'Înregistrarea nu e activă încă. Revino puțin mai târziu.';
  if (msg.includes('network') || msg.includes('fetch')) return 'Problemă de rețea. Verifică conexiunea.';
  return 'A apărut o eroare. Încearcă din nou.';
}
