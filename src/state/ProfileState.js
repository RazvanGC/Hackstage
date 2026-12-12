import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { initial, insights, toggle } from '../data/profile';
import { loadAccount, saveAccount } from '../services/db';

const ProfileContext = createContext(null);
export const useProfile = () => useContext(ProfileContext);

export function ProfileProvider({ children }) {
  const { user } = useAuth();
  return (
    <Session key={user?.uid} user={user}>
      {children}
    </Session>
  );
}

function Session({ user, children }) {
  const key = 'nibiru.account.home.v2:' + user?.uid;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const writing = useRef(false);
  const name = user?.displayName || user?.email?.split('@')[0] || 'Fan nou';

  useEffect(() => {
    if (!user?.uid) return;
    let live = true;
    async function load() {
      const raw = await AsyncStorage.getItem(key);
      if (raw) return JSON.parse(raw);
      // A new phone gets the copy saved in Supabase (user_settings.account).
      const remote = await loadAccount().catch(() => null);
      if (remote?.active && remote[remote.active]) return remote;
      // Old fictional concert IDs cannot represent attendance at Home concerts.
      const legacy = await AsyncStorage.getItem('nibiru.account.demo.v1:' + user.uid);
      const old = legacy && JSON.parse(legacy).newcomer;
      const newcomer = { ...initial.newcomer, name };
      if (old) {
        if (old.name !== initial.newcomer.name) newcomer.name = old.name;
        newcomer.attended = old.attended.map((value) =>
          value === 'Promenada Nibiru 2027' ? 'Nibiru 2027' : value,
        );
        newcomer.genres = old.genres;
        newcomer.ready = old.ready;
      }
      return { ...initial, active: 'newcomer', newcomer };
    }
    load()
      .then((value) => {
        if (live) setData(value);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [key, name, retry, user?.uid]);

  async function persist(next) {
    if (!data || writing.current) return false;
    writing.current = true;
    setBusy(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      // Name + genres also go to the Supabase profile (recommendations use them); offline is fine.
      saveAccount(next).catch((e) => console.warn('[profile] sync failed:', e?.message ?? e));
      setData(next);
      return true;
    } catch {
      Alert.alert('Salvarea a eșuat', 'Încearcă din nou.');
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const profile = data?.[data.active] ?? initial.newcomer;
  const save = (next) => persist({ ...data, [data.active]: next });
  const bookmark = (id) => save({ ...profile, saved: toggle(profile.saved, id) });
  return (
    <ProfileContext.Provider
      value={{
        profile,
        stats: insights(profile),
        active: data?.active,
        busy: busy || !data,
        failed,
        retry: () => {
          setFailed(false);
          setRetry((n) => n + 1);
        },
        save,
        bookmark,
        switchProfile: () =>
          persist({ ...data, active: data.active === 'demo' ? 'newcomer' : 'demo' }),
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}
