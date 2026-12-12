import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { forecastSnapshots } from '../src/ml/supabaseForecast.js';

const bundle = JSON.parse(readFileSync(new URL('../src/ml/generated/crowd-models-10.json', import.meta.url), 'utf8'));
const now = Date.parse('2027-07-01T18:00:00Z');
const venues = bundle.locations.map(({ id }) => ({ id, capacity: 1000, active: true }));
const observations = venues.flatMap(({ id }) => Array.from({ length: 7 }, (_, index) => ({
  area_id: id, taken_at: new Date(now - index * 600000).toISOString(),
  people: index + 1, crowd: 0.4 - index * 0.01,
})));

test('real snapshots produce both forecasts for every location without using app users as attendance', () => {
  const { rows, unavailable } = forecastSnapshots(bundle, venues, observations, [], now);
  assert.deepEqual(unavailable, []);
  assert.equal(rows.length, 28);
  for (const row of rows) {
    assert.ok([30, 60].includes(row.horizon_min));
    assert.ok(row.crowd >= 0 && row.crowd <= 1);
    assert.equal(row.people, null);
    assert.equal(row.computed_at, new Date(now).toISOString());
    assert.equal(row.model, 'synthetic-xgboost-10m');
  }
});

test('stale, missing, zero-signal and discontinuous observations are not fabricated', () => {
  const id = venues[0].id;
  const remaining = observations.filter((row) => row.area_id !== id);
  assert.ok(forecastSnapshots(bundle, venues, remaining, [], now).unavailable.includes(id));
  assert.ok(forecastSnapshots(bundle, venues, observations, [], now + 21 * 60000).unavailable.includes(id));
  const noSignal = observations.map((row) => row.area_id === id ? { ...row, people: 0 } : row);
  assert.ok(forecastSnapshots(bundle, venues, noSignal, [], now).unavailable.includes(id));
  const twoSamples = observations.filter((row) => row.area_id !== id || Date.parse(row.taken_at) >= now - 600000);
  const rows = forecastSnapshots(bundle, venues, twoSamples, [], now).rows.filter((row) => row.venue_id === id);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.model === 'extrapolation-10m'));
  const gap = observations.filter((row) => row.area_id !== id || Date.parse(row.taken_at) !== now - 600000);
  assert.ok(forecastSnapshots(bundle, venues, gap, [], now).unavailable.includes(id));
});
