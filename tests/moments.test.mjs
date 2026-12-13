import test from 'node:test';
import assert from 'node:assert/strict';
import { toMin } from '../src/lib/clock.js';
import { concertFor, groupMoments, momentTag, wrappedFrom } from '../src/lib/moments.js';

const concerts = [
  { id: 'irina', artist: 'Irina Rimes', areaId: 'promenada', start: '21:45', end: '23:00' },
  { id: 'luis', artist: 'Luis Gabriel', areaId: 'beraria', start: '23:30', end: '01:00' },
  { id: 'later', artist: 'Fără oră', areaId: 'arena' },
];
const name = (id) => ({ promenada: 'Promenada Nibiru', beraria: 'Berăria Nibiru', parc: 'Parcul de distracții' })[id] ?? id;
const m = (id, areaId, at, user = 'u1') => ({ id, areaId, at: toMin(at), user, uri: `${id}.jpg` });

test('a photo is matched to the artist on that stage at that time', () => {
  assert.equal(concertFor(m('a', 'promenada', '22:10'), concerts)?.id, 'irina');
  assert.equal(concertFor(m('b', 'promenada', '21:38'), concerts)?.id, 'irina'); // 10 min grace
  assert.equal(concertFor(m('c', 'promenada', '21:20'), concerts), null);
  assert.equal(concertFor(m('d', 'beraria', '22:10'), concerts), null); // right time, other stage
  assert.equal(concertFor(m('e', 'beraria', '00:40'), concerts)?.id, 'luis'); // after midnight
  assert.equal(concertFor(m('f', 'arena', '22:00'), concerts), null); // concert without a start time
});

test('tags name the artist, or the place when nobody was on stage', () => {
  assert.deepEqual(
    { ...momentTag(m('a', 'promenada', '22:10'), concerts, name), concert: undefined },
    { title: 'Irina Rimes', time: '22:10', concert: undefined }
  );
  assert.equal(momentTag(m('b', 'parc', '20:30'), concerts, name).title, 'Parcul de distracții');
});

test('albums: concerts first in stage order, then places by number of photos', () => {
  const groups = groupMoments(
    [
      m('1', 'parc', '20:30'),
      m('2', 'beraria', '22:00', 'u2'),
      m('3', 'beraria', '22:05', 'u3'),
      m('4', 'promenada', '22:10'),
      m('5', 'promenada', '22:20', 'u2'),
      m('6', 'beraria', '23:40'),
    ],
    concerts,
    name
  );
  assert.deepEqual(groups.map((g) => g.key), ['concert:irina', 'concert:luis', 'place:beraria', 'place:parc']);
  assert.equal(groups[0].subtitle, 'Promenada Nibiru · 21:45–23:00');
  assert.equal(groups[0].people, 2);
  assert.deepEqual(groups[0].moments.map((x) => x.id), ['5', '4']); // newest first
  assert.equal(groups[2].subtitle, 'Înainte de Luis Gabriel · 23:30');
  assert.equal(groups[3].subtitle, 'În afara concertelor');
});

test('wrapped: stops in time order, concerts caught, counts', () => {
  const w = wrappedFrom([m('1', 'promenada', '22:10'), m('2', 'parc', '20:30'), m('3', 'promenada', '22:15'), m('4', 'beraria', '21:20')], concerts, name);
  assert.deepEqual(w.stops.map((s) => [s.name, s.time, s.photos]), [
    ['Parcul de distracții', '20:30', 1],
    ['Berăria Nibiru', '21:20', 1],
    ['Promenada Nibiru', '22:10', 2],
  ]);
  assert.deepEqual(w.concerts.map((c) => c.artist), ['Irina Rimes']);
  assert.equal(w.places, 3);
  assert.equal(w.photos, 4);
  assert.equal(w.minutes, 105);
  assert.equal(wrappedFrom([], concerts, name).photos, 0);
});
