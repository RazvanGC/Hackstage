// Account store on the phone, for when there is no Supabase account behind
// the profile: Supabase not configured (.env.local missing, e.g. Expo Go demo)
// or the local demo user (guest). Same interface as accountStore() in
// src/services/account.js: read(), save(profile, record), timing(now).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CONCERTS, isTonight } from '../data/concerts';
import { DEMO } from '../data/demo';
import { fromRow, toRow } from '../data/profileRecord';
import { toMin } from '../lib/clock';

const KEY = 'nibiru.account.local.v1:';

// Demo evening in Bucharest time (UTC+3 in July).
const MIDNIGHT = Date.parse(`${DEMO.date}T00:00:00+03:00`);
const at = (min) => new Date(MIDNIGHT + min * 60000).toISOString();

// Tonight's set times from CONCERTS, in the shape of festival_set_times.
const TIMES = CONCERTS.filter(isTonight).map((c) => ({
  set_id: c.id,
  area_id: c.areaId,
  starts_at: at(toMin(c.start)),
  ends_at: at(toMin(c.end)),
}));

export function localAccountStore(user) {
  if (!user?.id) return null;
  const key = KEY + user.id;
  return {
    async read() {
      const raw = await AsyncStorage.getItem(key);
      return { ...fromRow(raw ? JSON.parse(raw) : null, user), source: 'local' };
    },
    async save(profile, record) {
      const row = toRow(profile, user.id, record.revision + 1);
      await AsyncStorage.setItem(key, JSON.stringify(row));
      return { ...fromRow(row, user), source: 'local' };
    },
    // The demo clock (1 iulie 2027, 22:15), like the feed and „Seara ta”.
    async timing() {
      return { now: MIDNIGHT + DEMO.now * 60000, snapshots: [], times: TIMES };
    },
  };
}
