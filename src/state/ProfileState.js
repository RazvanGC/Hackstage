import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { insights, toggle } from '../data/profile';
import { fromRow } from '../data/profileRecord';
import { CONCERTS } from '../data/concerts';
import { scheduleEvents, visitAdvice } from '../data/visitTiming';
import { supabase } from '../lib/supabase';
import { accountStore } from '../services/account';
import { updateProfile } from '../services/db';
import { demoTiming, localAccountStore } from '../services/localAccount';
import { useAppState } from './AppState';

// What „Când să mergi” shows before the visitor has chosen anything: the evening's headliner,
// the beer garden and the big wheel.
const HIGHLIGHTS = {
  saved: ['irina-rimes', 'luis-gabriel', 'activity-beergarden', 'activity-wheel'],
  favorites: [],
  genres: [],
  interests: [],
  seen: [],
  visited: [],
};

const ProfileContext = createContext(null);
export const useProfile = () => useContext(ProfileContext);

export function ProfileProvider({ children }) {
  const { user } = useAuth();
  return (
    <Session key={user?.id} user={user}>
      {children}
    </Session>
  );
}

function Session({ user, children }) {
  const { crowdReadings, forecasts } = useAppState();
  // Supabase account (festival_profiles); on the phone without Supabase or for
  // the local demo user (guest), so the app still works in Expo Go.
  const remote = !!supabase && !user?.demo;
  const store = useMemo(
    () => (remote ? accountStore(supabase, user?.id) : localAccountStore(user)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [remote, user?.id]
  );
  const [record, setRecord] = useState(null);
  const [timing, setTiming] = useState(null);
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const writing = useRef(false);
  useEffect(() => {
    if (!store) return;
    let live = true;
    let latest = 0;
    async function refresh() {
      const seq = ++latest;
      const now = Date.now();
      try {
        const result = await store.timing(now);
        // Demo: without set times in Supabase the card would never have an hour to suggest.
        if (live && seq === latest) setTiming(result.times?.length ? result : demoTiming());
      } catch {
        if (live && seq === latest) setTiming(demoTiming());
      }
    }
    store
      .read()
      .then((data) => {
        if (live) setRecord(data);
      })
      .catch((error) => {
        if (live)
          setFailed(
            error.code === 'PGRST205'
              ? 'Tabelul profilurilor nu este disponibil în Supabase.'
              : 'Profilul nu poate fi încărcat. Verifică autentificarea și conexiunea.',
          );
      });
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState !== 'background') refresh();
    }, 60000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      live = false;
      clearInterval(timer);
      listener.remove();
    };
  }, [store, attempt]);

  function retry() {
    setFailed('');
    setRecord(null);
    setAttempt((n) => n + 1);
  }
  async function save(next) {
    if (!store || !record || writing.current) return false;
    writing.current = true;
    setBusy(true);
    try {
      setRecord(await store.save(next, record));
      // Name + genres also feed the Supabase profile (Marius: recommendations); offline is fine.
      if (remote) {
        updateProfile(user.id, { name: next.name, tastes: next.genres }).catch((e) =>
          console.warn('[profile] sync failed:', e?.message ?? e)
        );
      }
      return true;
    } catch (error) {
      const conflict = ['23505', 'PGRST116', 'STALE'].includes(error?.code);
      if (conflict) retry();
      Alert.alert(
        'Profil nesalvat',
        conflict
          ? 'Profilul s-a schimbat pe alt dispozitiv. Verifică datele reîncărcate.'
          : 'Verifică conexiunea și încearcă din nou.',
      );
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const profile = record?.profile ?? fromRow(null, user ?? {}).profile;
  const events = useMemo(
    () => scheduleEvents(CONCERTS, timing?.times ?? [], timing?.now ?? 0),
    [timing],
  );
  const stats = insights(profile, events);
  // Crowd per place: the app's forecasts (simulated evening), replaced by real readings where they exist.
  const readings = useMemo(
    () => ({ ...forecasts, ...(remote ? crowdReadings : null) }),
    [forecasts, crowdReadings, remote],
  );
  const advice = useMemo(() => {
    if (!timing) return { status: 'loading' };
    const own = visitAdvice(profile, events, timing.snapshots, timing.now, readings);
    if (own.status === 'ok') return own;
    // Nothing chosen yet (or nothing of theirs in the next hour): tonight's highlights, so the
    // card always has an hour to suggest.
    const tonight = visitAdvice(HIGHLIGHTS, events, timing.snapshots, timing.now, readings);
    return tonight.status === 'ok'
      ? { ...tonight, results: tonight.results.map((item) => ({ ...item, reason: 'Popular în seara asta' })) }
      : own;
  }, [profile, events, timing, readings]);
  const bookmark = (id) => save({ ...profile, saved: toggle(profile.saved, id) });
  return (
    <ProfileContext.Provider
      value={{
        profile,
        stats,
        events,
        advice,
        timing,
        active: record ? user.id : null,
        busy: busy || !record,
        failed,
        configured: !!store,
        retry,
        save,
        bookmark,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}
