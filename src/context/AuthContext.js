import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Auth through Supabase. `user` keeps the shape the screens already use:
//   undefined = still loading · null = signed out · { uid, id, email } = signed in
// Without Supabase configured (.env.local), a local demo user is signed in so
// the app still opens on mock data.
const AuthContext = createContext(null);

const DEMO_USER = { uid: 'demo', id: 'demo', email: 'demo@local', demo: true };
const toUser = (session) => (session?.user ? { uid: session.user.id, id: session.user.id, email: session.user.email } : null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(supabase ? undefined : DEMO_USER);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setUser(toUser(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(toUser(session)));
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={{ user }}>{children}</AuthContext.Provider>;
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
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: name ? { name } : {} } });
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
