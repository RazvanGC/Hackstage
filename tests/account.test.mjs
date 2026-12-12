import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, insights } from './profileFixtures.mjs';
import { confirm, editions, toggle } from '../src/data/profile.js';

const { demo, newcomer } = initial;
test('new profile has no matches, with a saved festival', () => {
  const profile = confirm({
    ...newcomer,
    saved: ['galaxia'],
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
  assert.deepEqual(tie.observed, { Electronic: 1, Pop: 1 });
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
    genres: toggle(toggle(demo.genres, 'Pop'), 'Petrecere'),
  };
  assert.equal(insights(demo).picks[0].id, 'irina-rimes');
  const restored = JSON.parse(JSON.stringify(confirm(draft)));
  assert.equal(insights(restored).picks[0].id, 'leo-balkan-fire');
  assert.match(insights(restored).picks[0].reason, /Petrecere/);
  assert.equal(insights({ ...restored, favorites: ['iuly-neamtu'] }).picks[0].id, 'iuly-neamtu');
});

test('Home bookings influence discovery without becoming attendance', () => {
  const planned = { ...newcomer, saved: ['luis-gabriel'] };
  const stats = insights(planned);
  assert.equal(stats.total, 0);
  assert.equal(stats.picks[0].artist, 'Luis Gabriel');
  assert.match(stats.picks[0].reason, /salvat/);
  const seen = insights(
    confirm({ ...planned, seen: ['irina-rimes'], genres: ['Pop', 'Petrecere'] }),
  );
  assert.equal(seen.leaders[0].id, 'promenada');
  assert.equal(seen.total, 1);
  assert.equal(seen.picks.length, 3);
  assert.equal(
    seen.picks.some((item) => item.live),
    false,
  );
});
