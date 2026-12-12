import test from 'node:test';
import assert from 'node:assert/strict';
import { groupFeed, minutesAgo, rankPhotos } from '../src/lib/feed.js';

test('minutesAgo reads the feed time labels', () => {
  assert.equal(minutesAgo('acum'), 0);
  assert.equal(minutesAgo('acum 4 min'), 4);
  assert.equal(minutesAgo('acum 2 h'), 120);
  assert.equal(minutesAgo('acum 3 z'), 4320);
  assert.equal(minutesAgo(undefined), 0);
});

test('photos: fresh, liked and „going there” each pull a photo up', () => {
  const base = { time: 'acum 20 min', likes: 100, going: 10 };
  const ids = (list) => rankPhotos(list).map((p) => p.id);
  assert.deepEqual(ids([{ id: 'old', ...base }, { id: 'new', ...base, time: 'acum 1 min' }]), ['new', 'old']);
  assert.deepEqual(ids([{ id: 'few', ...base }, { id: 'liked', ...base, likes: 300 }]), ['liked', 'few']);
  assert.deepEqual(ids([{ id: 'stay', ...base }, { id: 'go', ...base, going: 40 }]), ['go', 'stay']);
  // a very liked older photo still beats a fresh one nobody liked
  assert.deepEqual(ids([{ id: 'fresh', time: 'acum', likes: 2, going: 0 }, { id: 'loved', time: 'acum 30 min', likes: 500, going: 60 }]), ['loved', 'fresh']);
  const ranked = rankPhotos([{ id: 'a', ...base }, { id: 'b', ...base, likes: 5 }]);
  assert.deepEqual(ranked.map((p) => p.top), [true, false]);
  assert.deepEqual(rankPhotos([]), []);
  assert.equal(rankPhotos([{ id: 'x', time: 'acum' }])[0].top, true); // no likes, no going: no NaN
});

test('places: the most appreciated and the fullest first; posts without a place are left out', () => {
  const posts = [
    { id: '1', areaId: 'bar', time: 'acum', likes: 50, going: 5 },
    { id: '2', areaId: 'bar', time: 'acum 5 min', likes: 150, going: 9 },
    { id: '3', areaId: 'stage', time: 'acum', likes: 900, going: 80 },
    { id: '4', areaId: 'kiosk', time: 'acum', likes: 20, going: 1 },
    { id: '5', time: 'acum', likes: 9999 },
  ];
  const people = { bar: 400, stage: 300, kiosk: 30 };
  const groups = groupFeed(posts, (id) => people[id]);
  assert.deepEqual(groups.map((g) => g.placeId), ['stage', 'bar', 'kiosk']);
  assert.deepEqual(
    groups.map((g) => [g.likes, g.going, g.people]),
    [[900, 80, 300], [200, 14, 400], [20, 1, 30]],
  );
  assert.deepEqual(groups[1].posts.map((p) => p.id), ['2', '1']);
  // more people there can beat more likes
  assert.equal(groupFeed(posts, (id) => ({ bar: 4000, stage: 100, kiosk: 30 })[id])[0].placeId, 'bar');
  // unknown crowd: appreciation alone decides
  const unknown = groupFeed(posts);
  assert.deepEqual(unknown.map((g) => g.placeId), ['stage', 'bar', 'kiosk']);
  assert.equal(unknown[0].people, null);
});
