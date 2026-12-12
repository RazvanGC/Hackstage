import test from 'node:test';
import assert from 'node:assert/strict';
import { ITINERARIES, PLACE_RATINGS } from '../src/data/itineraries.js';
import { castVote, placeRatings, rankItineraries, ratingText, tally } from '../src/lib/itineraries.js';

const list = [
  { id: 'a', likes: 10, dislikes: 2, stops: [{ placeId: 'x' }, { placeId: 'y' }] },
  { id: 'b', likes: 9, dislikes: 1, stops: [{ placeId: 'y' }, { placeId: 'y' }] },
  { id: 'c', likes: 3, dislikes: 3, stops: [{ placeId: 'z' }] },
];
const base = { x: { rating: 4, votes: 10 }, y: { rating: 4.95, votes: 20 }, z: { rating: 1, votes: 5 } };

test('most appreciated first; a tie goes to the better share of likes', () => {
  assert.deepEqual(rankItineraries(list).map((i) => i.id), ['b', 'a', 'c']);
  assert.deepEqual(rankItineraries(list, { a: 1 }).map((i) => i.id), ['a', 'b', 'c']);
  assert.deepEqual(rankItineraries(list, { b: -1 }).map((i) => i.id), ['a', 'b', 'c']);
  assert.deepEqual(tally(list[0], 1), { likes: 11, dislikes: 2, score: 9, share: 11 / 13 });
});

test('a vote is one like or one dislike; the same button again takes it back', () => {
  let votes = castVote({}, 'a', 1);
  assert.deepEqual(votes, { a: 1 });
  votes = castVote(votes, 'a', -1);
  assert.deepEqual(votes, { a: -1 });
  assert.deepEqual(castVote(votes, 'a', -1), {});
});

test('your vote moves the rating of every place on the itinerary, once per place, within 1–5', () => {
  assert.deepEqual(placeRatings(base, list), {
    x: { rating: 4, votes: 10, change: 0 },
    y: { rating: 5, votes: 20, change: 0 }, // 4.95 rounds to one decimal
    z: { rating: 1, votes: 5, change: 0 },
  });
  const liked = placeRatings(base, list, { a: 1, b: 1, c: -1 });
  assert.deepEqual(liked.x, { rating: 4.1, votes: 11, change: 1 });
  assert.deepEqual(liked.y, { rating: 5, votes: 22, change: 2 }); // capped, b counts y once
  assert.deepEqual(liked.z, { rating: 1, votes: 6, change: -1 }); // never under 1
  assert.equal(base.x.rating, 4); // the base stays untouched
  assert.equal(ratingText(4), '4,0');
});

test('demo itineraries only use places that have a rating', () => {
  assert.ok(ITINERARIES.length >= 5);
  for (const itinerary of ITINERARIES) {
    assert.ok(itinerary.stops.length >= 3, itinerary.id);
    for (const stop of itinerary.stops) assert.ok(PLACE_RATINGS[stop.placeId], `${itinerary.id}: ${stop.placeId}`);
  }
  assert.equal(new Set(ITINERARIES.map((i) => i.id)).size, ITINERARIES.length);
});
