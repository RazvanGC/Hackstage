import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Auth through Supabase. `user` keeps the shape the screens already use:
//   undefined = still loading · null = signed out
//   { uid, id, email, displayName, user_metadata } = signed in
// Without Supabase configured (.env.local), a local demo user is signed in so
// the app still opens on mock data. `guest` = that demo user (also chosen from
// the login screen, Adriana): previews stay on the phone, no location pings.
// Push tokens are registered by AppState (src/services/push.js) once signed in.
const AuthContext = createContext(null);

const DEMO_USER = { uid: 'demo', id: 'demo', email: 'demo@local', displayName: 'Demo', user_metadata: {}, demo: true };
const toUser = (session) => {
  const u = session?.user;
  // Anonymous sessions are not an account (Alexia): treated as signed out.
  if (!u || u.is_anonymous) return null;
  const meta = u.user_metadata ?? {};
  return {
    uid: u.id,
    id: u.id,
    email: u.email,
    displayName: meta.name || meta.display_name || null,
    user_metadata: meta,
    // 'organizer' opens the organizer panel. app_metadata is set only on the
    // server (Supabase dashboard / service role), so users can't give it to themselves.
    role: u.app_metadata?.role ?? null,
  };
};

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(supabase ? undefined : DEMO_USER);
  const [guestMode, setGuestMode] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    const signedIn = (session) => {
      const next = toUser(session);
      setAccount(next);
      if (next) setGuestMode(false);
    };
    supabase.auth.getSession().then(({ data }) => signedIn(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => signedIn(session));
    return () => data.subscription.unsubscribe();
  }, []);

  // „Continuă în modul demo local” (login screen): the demo user, nothing synced.
  const user = guestMode && !account ? DEMO_USER : account;
  const value = {
    user,
    guest: !!user?.demo,
    enterGuest: () => setGuestMode(true),
    exitGuest: () => setGuestMode(false),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// ---- actions for the login / register / account screens -----------------------
// Errors are thrown with a `code` the screens turn into Romanian messages.
const fail = (error) => {
  const e = new Error(error.message);
  e.code = error.code ?? error.name;
  e.status = error.status;
  throw e;
};

export async function signIn(email, password) {
  if (!supabase) return;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) fail(error);
}

// Returns { needsConfirmation } when the project requires email confirmation.
export async function signUp(email, password, name) {
  if (!supabase) return { needsConfirmation: false };
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: name ? { name, display_name: name } : {} } });
  if (error) fail(error);
  return { needsConfirmation: !data.session };
}

export async function signOut() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) fail(error);
}

// Supabase Auth error codes → message for the user.
export function authErrorMessage(e) {
  const code = e?.code ?? '';
  const msg = (e?.message ?? '').toLowerCase();
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'Email sau parolă incorectă.';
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
