import { fromRow, toRow } from '../data/profileRecord.js';

export function accountStore(db, uid) {
  if (!db || !uid) return null;

  async function currentUser() {
    const { data, error } = await db.auth.getUser();
    if (error) throw error;
    if (data.user?.id !== uid || data.user.is_anonymous) throw new Error('Session changed');
    return data.user;
  }

  return {
    async read() {
      const { data, error } = await db
        .from('festival_profiles')
        .select('*')
        .eq('user_id', uid)
        .maybeSingle();
      // Only a missing table permits metadata storage. Never bypass an RLS or network error.
      if (error && error.code !== 'PGRST205') throw error;
      if (data) return { ...fromRow(data, { id: uid }), source: 'table' };
      const user = await currentUser();
      const record = fromRow(user.user_metadata?.festival_profile, user);
      // A new table takes over on the next save, preserving the existing selections.
      return error
        ? { ...record, source: 'metadata' }
        : { ...record, revision: 0, source: 'table' };
    },
    async save(profile, record) {
      const { revision, source } = record;
      const row = toRow(profile, uid, revision + 1);
      if (source === 'metadata') {
        const user = await currentUser();
        const previous = fromRow(user.user_metadata?.festival_profile, user);
        if (previous.revision !== revision)
          throw Object.assign(new Error('Profile changed'), { code: 'STALE' });
        const { data, error } = await db.auth.updateUser({
          data: { display_name: row.display_name, festival_profile: row },
        });
        if (error) throw error;
        if (data.user?.id !== uid || !data.user.user_metadata?.festival_profile)
          throw new Error('Profile not saved');
        return { ...fromRow(data.user.user_metadata.festival_profile, data.user), source };
      }
      const table = db.from('festival_profiles');
      const write = revision
        ? table.update(row).eq('user_id', uid).eq('revision', revision)
        : table.insert(row);
      const { data, error } = await write.select('*').single();
      if (error) throw error;
      return { ...fromRow(data, { id: uid }), source };
    },
    async timing(now) {
      const [schedule, measurements] = await Promise.all([
        db.from('festival_set_times').select('set_id,area_id,starts_at,ends_at'),
        db
          .from('crowd_snapshots')
          .select('area_id,taken_at,crowd')
          .gte('taken_at', new Date(now - 70 * 60000).toISOString())
          .order('taken_at', { ascending: false }),
      ]);
      if (measurements.error && schedule.error) throw measurements.error;
      return { times: schedule.data ?? [], snapshots: measurements.data ?? [], now };
    },
  };
}
