// Conturi locale, pentru când aplicația rulează FĂRĂ Supabase (.env.local lipsă):
// înregistrarea și autentificarea merg pe telefon (AsyncStorage), ca aplicația să poată fi
// testată cap-coadă cu mai mulți utilizatori. Cu Supabase configurat fișierul acesta nu e
// folosit deloc (vezi context/AuthContext.js) — conturile reale sunt în Supabase Auth.
//
// NU este un mecanism de securitate: totul stă pe dispozitiv, nimic nu se sincronizează.
// Utilizatorii au `demo: true` (ca modul demo local), deci nu trimit locație / preview-uri.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { writeAge } from '../journey/age';

const ACCOUNTS = 'nibiru.localAccounts.v1';
const SESSION = 'nibiru.localSession.v1';
const PROFILE = 'nibiru.account.local.v1:'; // services/localAccount.js
const AGE = 'nibiru.journey.age.v1:'; // journey/useBirthYear.js

// Utilizatorii de test: câte unul pentru fiecare fel de om care folosește aplicația.
// Aceeași parolă la toți. Aceleași conturi se pot crea și în Supabase cu
// scripts/seed-test-users.mjs.
export const TEST_PASSWORD = 'nibiru2027';
export const TEST_USERS = [
  {
    id: 'test-ana',
    email: 'ana@test.nibiru',
    name: 'Ana Popescu',
    about: 'Vizitator nou · fără preferințe',
  },
  {
    id: 'test-mihai',
    email: 'mihai@test.nibiru',
    name: 'Mihai Ionescu',
    about: 'Profil complet · Pop și Petrecere, concerte salvate',
    birthYear: 1999,
    profile: {
      ready: true,
      genres: ['Pop', 'Petrecere'],
      interests: [],
      favorites: ['irina-rimes'],
      saved: ['irina-rimes', 'luis-gabriel'],
      seen: [],
      attended: [],
      visited: [],
    },
  },
  {
    id: 'test-ioana',
    email: 'ioana@test.nibiru',
    name: 'Ioana Marin',
    about: 'Minoră (16 ani) · planul serii fără locuri 18+',
    birthYear: 2011,
  },
  {
    id: 'test-organizator',
    email: 'organizator@test.nibiru',
    name: 'Elena Dobre',
    role: 'organizer',
    about: 'Organizator · panoul /organizer',
  },
];

// Amprentă simplă (FNV-1a), doar ca parola să nu stea în clar pe telefon.
function fingerprint(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}
const secret = (email, password) => fingerprint(`${email}\u0000${password}`);
const normal = (email) => String(email ?? '').trim().toLowerCase();
const fail = (code) => {
  throw Object.assign(new Error(code), { code });
};

const toUser = (a) => ({
  uid: a.id,
  id: a.id,
  email: a.email,
  displayName: a.name || null,
  user_metadata: a.name ? { name: a.name, display_name: a.name } : {},
  role: a.role ?? null,
  demo: true, // nimic nu pleacă de pe telefon
  local: true, // dar e un cont cu nume și email, nu „Demo”
});

async function readAccounts() {
  let saved = [];
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS);
    saved = raw ? JSON.parse(raw) : [];
  } catch {
    saved = [];
  }
  // Utilizatorii de test există mereu, cu parola de test.
  const tests = TEST_USERS.map((t) => ({ ...t, secret: secret(t.email, TEST_PASSWORD) }));
  return [...tests, ...saved.filter((a) => !tests.some((t) => t.email === a.email))];
}

// Prima intrare a unui utilizator de test: profilul și anul nașterii lui, dacă nu există deja.
async function seed(account) {
  const test = TEST_USERS.find((t) => t.id === account.id);
  if (!test) return;
  if (test.profile && !(await AsyncStorage.getItem(PROFILE + test.id))) {
    const p = test.profile;
    const row = {
      user_id: test.id,
      display_name: test.name,
      ready: p.ready,
      revision: 1,
      genres: p.genres,
      interests: p.interests,
      favorites: p.favorites,
      saved_ids: p.saved,
      seen_ids: p.seen,
      attended: p.attended,
      visited: p.visited,
    };
    await AsyncStorage.setItem(PROFILE + test.id, JSON.stringify(row));
  }
  if (test.birthYear && !(await AsyncStorage.getItem(AGE + test.id))) {
    await AsyncStorage.setItem(AGE + test.id, writeAge(test.birthYear));
  }
}

const listeners = new Set();
const emit = (user) => listeners.forEach((l) => l(user));

// Ca supabase.auth.onAuthStateChange: listener(user | null) la fiecare intrare / ieșire.
export function onLocalAuthChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Sesiunea păstrată pe telefon (rămâi conectat după repornire).
export async function localSession() {
  try {
    const id = await AsyncStorage.getItem(SESSION);
    if (!id) return null;
    const account = (await readAccounts()).find((a) => a.id === id);
    return account ? toUser(account) : null;
  } catch {
    return null;
  }
}

export async function localSignIn(email, password) {
  const address = normal(email);
  const account = (await readAccounts()).find((a) => a.email === address);
  if (!account || account.secret !== secret(address, password)) fail('invalid_credentials');
  await seed(account);
  await AsyncStorage.setItem(SESSION, account.id);
  const user = toUser(account);
  emit(user);
  return user;
}

export async function localSignUp(email, password, name) {
  const address = normal(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) fail('email_address_invalid');
  if (String(password ?? '').length < 6) fail('weak_password');
  const accounts = await readAccounts();
  if (accounts.some((a) => a.email === address)) fail('user_already_exists');
  const account = {
    id: `local-${fingerprint(address)}`,
    email: address,
    name: String(name ?? '').trim(),
    role: null,
    secret: secret(address, password),
  };
  const own = accounts.filter((a) => !TEST_USERS.some((t) => t.id === a.id));
  await AsyncStorage.setItem(ACCOUNTS, JSON.stringify([...own, account]));
  await AsyncStorage.setItem(SESSION, account.id);
  const user = toUser(account);
  emit(user);
  return user;
}

export async function localSignOut() {
  await AsyncStorage.removeItem(SESSION);
  emit(null);
}
