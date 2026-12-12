import { CONCERTS } from '../src/data/concerts.js';
import { editions, insights as calculate } from '../src/data/profile.js';
export const insights = (profile) =>
  calculate(profile, [...CONCERTS, ...demoHistory.map((item) => ({ ...item, ended: true }))]);
// The Home schedule has no archive. Keep historical demo visits separate.
export const demoHistory = [
  ['a', 'arena', 'Electronic'],
  ['b', 'promenada', 'Pop'],
  ['c', 'arena', 'Electronic'],
  ['d', 'promenada', 'Pop'],
  ['e', 'arena', 'Electronic'],
  ['f', 'promenada', 'Pop'],
].map(([id, areaId, genre], index) => ({
  id,
  areaId,
  genre,
  live: false,
  artist: 'Set demo ' + (index + 1),
}));

export const past = [...CONCERTS.filter((event) => event.live), ...demoHistory];
const fresh = {
  name: 'Fan nou',
  genres: [],
  favorites: [],
  seen: [],
  attended: [],
  saved: [],
  interests: [],
  visited: [],
  ready: false,
};
export const initial = {
  active: 'demo',
  newcomer: fresh,
  demo: {
    ...fresh,
    name: 'Alexis P.',
    ready: true,
    genres: ['Pop'],
    interests: ['art', 'thrill'],
    seen: ['a', 'b', 'c', 'd', 'e'],
    attended: editions.slice(0, 3),
  },
};
