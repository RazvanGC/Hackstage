import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_RULES, PLACE_INFO, SCHEDULE } from '../src/data/schedule.js';
import { CONCERTS } from '../src/data/concerts.js';
import { VENUES } from '../src/data/venues.js';
import { buildIndex, normalize, search } from '../src/lib/search.js';

// Venues and food as the hooks give them (mock.js needs images, so not imported here).
const areas = VENUES.map((v) => ({ ...v, genre: v.id === 'thefool' ? 'Stand-up' : 'Pop', vibe: 'Live' }));
const food = [
  { id: 'trevi', name: 'Trevi Pizza', kind: 'Pizza' },
  { id: 'kfc', name: 'KFC', kind: 'Pui' },
];
const events = CONCERTS.map((c) => ({ ...c, area: areas.find((a) => a.id === c.areaId) }));
const festivals = [{ id: 'galaxia', name: 'Galaxia Festival', dates: '15–18 iulie' }];
const places = [...areas, ...food].map((p) => ({ ...p, ...PLACE_INFO[p.id] }));

const index = buildIndex({ events, areas, food, schedule: SCHEDULE, festivals, places, ageRules: AGE_RULES });
const ids = (sections) => sections.flatMap((s) => s.items.map((e) => e.id));
const types = (sections) => sections.map((s) => s.type);

test('diacritics and case do not matter', () => {
  assert.equal(normalize('Berăria ȘȚÎÂ'), 'beraria stia');
  assert.equal(normalize('Iuly  Neamțu!'), 'iuly neamtu');
  assert.deepEqual(ids(search(index, 'neamtu')), ['iuly-neamtu']);
  assert.deepEqual(ids(search(index, 'NEAMȚU')), ['iuly-neamtu']);
});

test('empty query finds nothing', () => {
  assert.deepEqual(search(index, ''), []);
  assert.deepEqual(search(index, '   '), []);
});

test('finds artists, venues, food and events, grouped in order', () => {
  assert.deepEqual(types(search(index, 'irina')), ['artist']);
  assert.deepEqual(ids(search(index, 'pizza')), ['trevi']);
  assert.ok(ids(search(index, 'galaxia')).includes('galaxia'));
  assert.ok(ids(search(index, 'open mic')).includes('open-mic'));
  // „fool”: the venue first, its shows after.
  const fool = search(index, 'fool');
  assert.deepEqual(types(fool), ['venue', 'event']);
  assert.equal(fool[0].items[0].id, 'thefool');
});

test('every word must match', () => {
  assert.deepEqual(ids(search(index, 'luis gabriel')), ['luis-gabriel']);
  assert.deepEqual(ids(search(index, 'luis pizza')), []);
});

test('title matches come before keyword matches', () => {
  // Napoli only by its cuisine, Trevi Pizza by its name: Trevi first.
  const idx = buildIndex({ food: [{ id: 'napoli', name: 'Napoli', kind: 'Pizza' }, ...food] });
  assert.deepEqual(ids(search(idx, 'pizza')), ['trevi', 'napoli']);
  // Artists are found through their venue too.
  assert.deepEqual(ids(search(index, 'beraria')).slice(0, 2), ['luis-gabriel', 'iuly-neamtu']);
});

test('concerts are not listed twice (artist and event)', () => {
  const all = ids(search(index, 'irina'));
  assert.equal(all.filter((id) => id === 'irina-rimes').length, 1);
});

test('ended concerts and food activities are left out', () => {
  const withEnded = buildIndex({ events: [{ ...events[0], ended: true }], areas, food, schedule: SCHEDULE });
  assert.equal(ids(search(withEnded, 'irina')).length, 0);
  assert.ok(!index.some((e) => e.type === 'event' && e.ref.kind === 'food'));
});

test('alcohol only from 18; unknown age sees only what has no limit', () => {
  assert.ok(!ids(search(index, 'ursus')).includes('ursus'));
  assert.ok(!ids(search(index, 'ursus', { age: 16 })).includes('ursus'));
  assert.ok(ids(search(index, 'ursus', { age: 18 })).includes('ursus'));
});

test('minAge on a place applies to what happens there', () => {
  const strict = places.map((p) => (p.id === 'thefool' ? { ...p, minAge: 18 } : p));
  const idx = buildIndex({ events, areas, food, schedule: SCHEDULE, places: strict, ageRules: AGE_RULES });
  assert.deepEqual(ids(search(idx, 'open mic', { age: 15 })), []);
  assert.ok(ids(search(idx, 'open mic', { age: 20 })).includes('open-mic'));
});
