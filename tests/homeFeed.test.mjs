import test from 'node:test';
import assert from 'node:assert/strict';
import { categoriesFor, categoryOf, inCategory, mergePicks } from '../src/lib/homeFeed.js';

const group = (placeId, kind) => ({ placeId, place: { id: placeId, kind } });

test('categoryOf maps the place kinds, food by default', () => {
  assert.equal(categoryOf({ kind: 'DJ' }), 'music');
  assert.equal(categoryOf({ kind: 'Bar' }), 'drinks');
  assert.equal(categoryOf({ kind: 'Cafenea' }), 'coffee');
  assert.equal(categoryOf({ kind: 'Magazin' }), 'shops');
  assert.equal(categoryOf({ kind: 'Pizza' }), 'food');
  assert.equal(categoryOf({ kind: 'Desert' }), 'food');
  assert.equal(categoryOf(undefined), 'food');
});

test('categoriesFor shows only chips with places, Toate first', () => {
  const ids = categoriesFor([group('a', 'Bar'), group('b', 'Pizza')]).map((c) => c.id);
  assert.deepEqual(ids, ['all', 'drinks', 'food']);
});

test('inCategory filters and keeps the order', () => {
  const groups = [group('a', 'Bar'), group('b', 'Pizza'), group('c', 'Bar')];
  assert.deepEqual(inCategory(groups, 'drinks').map((g) => g.placeId), ['a', 'c']);
  assert.equal(inCategory(groups, 'all'), groups);
});

test('mergePicks: best ML pick first, then ideas and picks in turns, no repeats', () => {
  const recs = [{ id: 'arena' }, { id: 'beraria' }, { id: 'parc' }];
  const ideas = [{ placeId: 'beraria' }, { placeId: 'trevi' }];
  assert.deepEqual(
    mergePicks(recs, ideas).map((c) => `${c.source}:${c.placeId}`),
    ['rec:arena', 'idea:beraria', 'idea:trevi', 'rec:parc']
  );
});

test('mergePicks skips places already on screen and stops at the limit', () => {
  const recs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const cards = mergePicks(recs, [], { skip: ['a'], limit: 2 });
  assert.deepEqual(cards.map((c) => c.placeId), ['b', 'c']);
});
