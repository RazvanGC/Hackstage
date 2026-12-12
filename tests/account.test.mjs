import test from 'node:test';
import assert from 'node:assert/strict';
import { confirm, editions, initial, insights, toggle } from '../src/data/profile.js';

const { demo, newcomer } = initial;
test('new profile has no matches, even with saved sets and a festival', () => {
  const profile = confirm({
    ...newcomer,
    saved: ['pulse'],
    attended: [editions[0]],
  });
  assert.equal(profile.ready, true);
  assert.deepEqual(insights(profile).picks, []);
  assert.equal(insights(profile).total, 0);
});

test('only distinct confirmed sets count, including a first set and a tie', () => {
  const first = confirm({ ...newcomer, seen: ['a', 'a'] });
  assert.deepEqual(first.attended, [editions[0]]);
  assert.equal(insights(first).total, 1);
  const tie = insights({ ...first, seen: ['a', 'b', 'a'] });
  assert.deepEqual(tie.leaders.map((stage) => stage.id).sort(), ['arena', 'promenada']);
  assert.deepEqual(tie.observed, { House: 1, Techno: 1 });
  assert.equal(insights(demo).leaders[0].count, 3);
  assert.equal(insights(demo).total, 5);
});

test('same festival can have multiple editions without duplicates', () => {
  const [, a, b] = editions;
  assert.deepEqual(confirm({ ...demo, attended: [a, a, b] }).attended, [a, b, editions[0]]);
});

test('discarding a draft leaves the original intact, confirmed choices survive serialization', () => {
  const draft = {
    ...demo,
    genres: toggle(toggle(demo.genres, 'Techno'), 'Rock'),
  };
  assert.equal(insights(demo).picks[0].id, 'pulse');
  const restored = JSON.parse(JSON.stringify(confirm(draft)));
  assert.equal(insights(restored).picks[0].id, 'echo');
  assert.match(insights(restored).picks[0].reason, /Rock/);
  assert.equal(insights({ ...restored, favorites: ['iris'] }).picks[0].id, 'iris');
});
