import test from 'node:test';
import assert from 'node:assert/strict';
import { accountStore } from '../src/services/account.js';

function setup() {
  const user = { id: 'auth-id', user_metadata: { display_name: 'Ana' } };
  const db = {
    error: { code: 'PGRST205' },
    auth: {
      getUser: async () => ({ data: { user } }),
      updateUser: async ({ data }) => {
        Object.assign(user.user_metadata, data);
        return { data: { user } };
      },
    },
    from(name) {
      assert.equal(name, 'festival_profiles');
      return {
        select() {
          return this;
        },
        eq(key, id) {
          assert.equal(key, 'user_id');
          assert.equal(id, user.id);
          return this;
        },
        maybeSingle: async () => ({ error: db.error, data: null }),
        insert(row) {
          this.row = row;
          return this;
        },
        async single() {
          return { data: this.row };
        },
      };
    },
  };
  return { db, user, store: accountStore(db, user.id) };
}

test('Supabase metadata preserves name, saved sets and preferences until the table exists', async () => {
  const { db, user, store } = setup();
  const first = await store.read();
  assert.equal(first.profile.name, 'Ana');
  const next = { ...first.profile, saved: ['irina-rimes'], genres: ['Pop'], ready: true };
  await store.save(next, first);
  assert.deepEqual((await store.read()).profile, next);
  await assert.rejects(store.save(next, first), { code: 'STALE' });
  db.error = null;
  const migrating = await store.read();
  assert.equal(migrating.source, 'table');
  assert.equal(migrating.revision, 0);
  assert.deepEqual((await store.save(migrating.profile, migrating)).profile, next);
  assert.equal(user.user_metadata.festival_profile.user_id, user.id);
});

test('account changes and permission errors cannot trigger a metadata write', async () => {
  const { db, user, store } = setup();
  const first = await store.read();
  user.id = 'another-id';
  await assert.rejects(store.save(first.profile, first), /Session changed/);
  assert.equal(user.user_metadata.festival_profile, undefined);
  user.id = 'auth-id';
  db.error = { code: '42501' };
  await assert.rejects(store.read(), { code: '42501' });
});
