import test from 'node:test';
import assert from 'node:assert/strict';
import { personalizedRecommendations } from '../src/ml/personalized.js';
import { crowdFromSupabase } from '../src/ml/supabaseCrowd.js';

const locations = [
  { id: 'a', genres: ['electronic'], activities: ['dance'], popularity: 0.5 },
  { id: 'b', genres: ['electronic'], activities: ['food'], popularity: 0.5 },
  { id: 'c', genres: ['rock'], activities: ['concert'], popularity: 0.5 },
  { id: 'closed', genres: ['electronic'], status: 'closed' },
];
const events = [
  { id: 'e1', areaId: 'c', genre: 'rock' },
  { id: 'e2', areaId: 'c', genre: 'rock' },
];
const run = (profile, forecasts = {}, quiet = false) => personalizedRecommendations(locations, profile, events, [], forecasts, quiet);

test('compatibility depends on preferences, never on crowd; crowd changes ranking', () => {
  const profile = { genres: ['electronic'], interests: [] };
  const forecasts = { a: { forecast: { 30: 0.95 } }, b: { forecast: { 30: 0.1 } } };
  const ordinary = run(profile, forecasts);
  const quiet = run(profile, forecasts, true);
  assert.notEqual(ordinary[0].id, quiet[0].id);
  for (const item of ordinary) assert.equal(item.compatibility, quiet.find((other) => other.id === item.id).compatibility);
  assert.ok(!ordinary.some((item) => item.id === 'closed'));
  assert.equal(ordinary.find((item) => item.id === 'c').compatibility, 0);
  assert.equal(run({ genres: [], interests: [] })[0].compatibility, null);
  assert.ok(run({ genres: ['rock'], interests: [] })[0].id === 'c');
});

test('only repeated distinct interactions gradually add a genre', () => {
  const empty = { genres: [], interests: [] };
  assert.equal(run({ ...empty, saved: ['e1'] })[0].compatibility, null);
  assert.equal(run({ ...empty, saved: ['e1'], favorites: ['e1'] })[0].compatibility, null);
  assert.equal(run({ ...empty, saved: ['e1', 'e2'] })[0].id, 'c');
  const activities = [{ id: 'd1', areaId: 'a', category: 'dance' }, { id: 'd2', areaId: 'a', category: 'dance' }];
  const activityResult = personalizedRecommendations(locations, { ...empty, visited: ['d1', 'd2'] }, events, activities, {});
  assert.equal(activityResult[0].id, 'a');
});

test('read adapter rejects stale or no-signal observations and stale forecasts', () => {
  const now = Date.parse('2027-07-01T20:00:00Z');
  const snapshots = [{ area_id: 'a', taken_at: new Date(now).toISOString(), people: 2, crowd: 0.5 }];
  const forecasts = [30, 60].map((horizon_min) => ({ venue_id: 'a', horizon_min, crowd: 0.7, computed_at: new Date(now).toISOString() }));
  const result = crowdFromSupabase(snapshots, forecasts, now);
  assert.deepEqual(result.a.crowd, [0.5]);
  assert.deepEqual(result.a.forecast, { 30: 0.7, 60: 0.7 });
  assert.deepEqual(crowdFromSupabase([{ ...snapshots[0], people: 0 }], forecasts, now), {});
  assert.deepEqual(crowdFromSupabase(snapshots, forecasts, now + 21 * 60000), {});
  assert.deepEqual(crowdFromSupabase(snapshots, forecasts.map((row) => ({ ...row, computed_at: new Date(now - 31 * 60000).toISOString() })), now).a.forecast, {});
});
