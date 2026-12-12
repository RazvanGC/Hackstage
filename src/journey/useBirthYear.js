// The birth year answered at check-in, kept on the phone per account
// (AsyncStorage), so the question comes only once. Shared by every screen
// that uses useJourney(). Later: the Supabase profile (festival_profiles).
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { askAge, readAge, writeAge } from './age';

const KEY = 'nibiru.journey.age.v1:';
const EMPTY = { loaded: false, birthYear: null, asked: false };

const cache = new Map(); // account id -> { loaded, birthYear, asked }
const listeners = new Set();

function put(uid, value) {
  cache.set(uid, value);
  listeners.forEach((l) => l());
}

function load(uid) {
  if (cache.has(uid)) return;
  cache.set(uid, EMPTY);
  AsyncStorage.getItem(KEY + uid)
    .then((raw) => put(uid, { loaded: true, ...readAge(raw) }))
    .catch(() => put(uid, { ...EMPTY, loaded: true }));
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// { birthYear, needsAge, save(birthYear | null) }; null = „Sari”.
// known: a year from elsewhere (the profile), used when nothing was answered.
export function useBirthYear(known = null) {
  const { user } = useAuth();
  const uid = user?.id ?? 'signed-out';
  const state = useSyncExternalStore(subscribe, () => cache.get(uid) ?? EMPTY);

  useEffect(() => load(uid), [uid]);

  const save = useCallback(
    (birthYear) => {
      const value = writeAge(birthYear);
      put(uid, { loaded: true, ...readAge(value) });
      AsyncStorage.setItem(KEY + uid, value).catch((e) => console.warn('[journey] age not saved:', e?.message ?? e));
    },
    [uid]
  );

  const birthYear = state.birthYear ?? known ?? null;
  return useMemo(
    () => ({ birthYear, needsAge: askAge({ ...state, birthYear }), save }),
    [birthYear, state, save]
  );
}
