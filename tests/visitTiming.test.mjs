import test from 'node:test';
import assert from 'node:assert/strict';
import { CONCERTS } from '../src/data/concerts.js';
import { fromRow, toRow } from '../src/data/profileRecord.js';
import { forecast, scheduleEvents, visitAdvice } from '../src/data/visitTiming.js';

const now = Date.parse('2026-12-12T21:40:00Z');
const at = (min) => new Date(now + min * 60000).toISOString();
const rows = (values, area = 'beraria') =>
  values.map((crowd, i) => ({ area_id: area, taken_at: at(-10 * i), crowd }));
const user = { id: 'be209bd0-b537-48fb-b651-ffaf4cca5f96', email: 'ion@example.test' };
const profile = { ...fromRow(null, user).profile, saved: ['luis-gabriel'] };
const events = (start, end = 90) =>
  scheduleEvents(
    CONCERTS,
    [{ set_id: 'luis-gabriel', area_id: 'beraria', starts_at: at(start), ends_at: at(end) }],
    now,
  );

test('profile roundtrip preserves choices and refuses another Supabase user ID', () => {
  const edited = {
    ...profile,
    interests: ['sport'],
    genres: ['Pop'],
    favorites: ['irina-rimes'],
    ready: true,
  };
  const row = toRow(edited, user.id, 2);
  assert.deepEqual(fromRow(row, user), { profile: edited, revision: 2 });
  assert.throws(() => fromRow(row, { id: 'other' }));
  assert.deepEqual(fromRow(null, { id: 'other' }).profile.saved, []);
});
test('rejects gaps, no signal, stale and impossible measurements', () => {
  for (const sample of [
    [],
    rows([0.1, 0.2]),
    rows([0, 0, 0]),
    rows([2, 0.4, 0.6]),
    rows([0.2, 0.3, 0.4]).map((item) => ({ ...item, taken_at: at(-20) })),
    [...rows([0.2, 0.3]), { taken_at: at(-32), crowd: 0.5 }],
  ])
    assert.equal(forecast(sample, now), null);
});
test('saved set recommendation allows for start time and handles midnight', () => {
  const result = visitAdvice(profile, events(40), rows([0.6, 0.65, 0.7]), now);
  assert.equal(result.results[0].chosen.offset, 30);
  assert.equal(result.results[0].chosen.percent, 45);
  assert.match(result.results[0].when, /00:20/);
  assert.equal(
    visitAdvice(profile, events(40), rows([0.6, 0.5, 0.4]), now).results[0].chosen.offset,
    0,
  );
  assert.equal(
    visitAdvice(profile, events(-5), rows([0.6, 0.65, 0.7]), now).results[0].chosen.offset,
    0,
  );
});
test('shared forecasts are used instead of an independent trend when supplied', () => {
  const readings = { beraria: { crowd: [0.6], forecast: { 30: 0.3, 60: 0.2 } } };
  const advice = visitAdvice(profile, events(40), rows([0.6, 0.5, 0.4]), now, readings);
  assert.equal(advice.results[0].chosen.offset, 30);
  assert.equal(advice.results[0].chosen.percent, 30);
  assert.equal(visitAdvice(profile, events(40), rows([0.6, 0.5, 0.4]), now, {}).status, 'forecast');
});
test('never invent a schedule, an unrelated crowd or an ended show', () => {
  const samples = rows([0.6, 0.7, 0.8]);
  assert.equal(
    visitAdvice(profile, scheduleEvents(CONCERTS, [], now), samples, now).status,
    'schedule',
  );
  assert.equal(visitAdvice(profile, events(95), samples, now).status, 'schedule');
  assert.equal(visitAdvice(profile, events(-80, -5), samples, now).status, 'empty');
  assert.equal(
    visitAdvice(profile, events(40), rows([0.7, 0.6, 0.5], 'arena'), now).status,
    'forecast',
  );
});
test('genre, favorite and activity signals work without a saved concert', () => {
  for (const criteria of [{ genres: ['Petrecere'] }, { favorites: ['luis-gabriel'] }]) {
    const advice = visitAdvice(
      { ...profile, saved: [], ...criteria },
      events(30),
      rows([0.4, 0.4, 0.4]),
      now,
    );
    assert.equal(advice.results[0].id, 'luis-gabriel');
  }
  const plan = visitAdvice(
    { ...profile, saved: ['activity-padel'] },
    [],
    rows([0.5, 0.55, 0.6], 'promenada'),
    now,
  );
  assert.equal(plan.results[0].chosen.offset, 60);
});
