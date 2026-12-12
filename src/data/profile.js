import { FESTIVAL, STAGES, stageById } from './mock.js';

// Demo clock follows the feed: midway through the festival.
export const editions = [
  FESTIVAL,
  'Electric Castle 2026',
  'Electric Castle 2025',
  'Summer Well 2026',
  'Jazz in the Park 2025',
];
export const past = [
  ['a', 'Luma', 'House', 'beach'],
  ['b', 'Orion', 'Techno', 'main'],
  ['c', 'Mira Sol', 'House', 'beach'],
  ['d', 'Kora', 'Pop', 'main'],
  ['e', 'Nox', 'Techno', 'beach'],
  ['f', 'Delta', 'Rock', 'main'],
].map(([id, artist, genre, stageId]) => ({ id, artist, genre, stageId }));

export const upcoming = [
  ['pulse', 'Pulse Theory', 'Techno', 'planet', '19:30'],
  ['tide', 'Tide Club', 'House', 'beach', '20:00'],
  ['echo', 'Echo Atlas', 'Rock', 'main', '21:00'],
  ['iris', 'Iris Nova', 'Pop', 'promenada', '21:30'],
  ['flux', 'Flux Mode', 'Drum & bass', 'planet', '22:30'],
].map(([id, artist, genre, stageId, time]) => ({
  id,
  artist,
  genre,
  stageId,
  time,
}));

const fresh = {
  name: 'Fan nou',
  genres: [],
  favorites: [],
  seen: [],
  attended: [],
  saved: [],
  ready: false,
};
export const initial = {
  active: 'demo',
  newcomer: fresh,
  demo: {
    ...fresh,
    name: 'Alex Marin',
    ready: true,
    genres: ['Techno'],
    seen: ['a', 'b', 'c', 'd', 'e'],
    attended: editions.slice(0, 3),
  },
};

export function toggle(values, id) {
  return values.includes(id) ? values.filter((value) => value !== id) : [...values, id];
}

export function confirm(profile) {
  const attended = new Set(profile.attended);
  if (profile.seen.length) attended.add(FESTIVAL);
  return {
    ...profile,
    name: profile.name.trim(),
    ready: true,
    attended: [...attended],
  };
}

export function insights(profile) {
  const sets = past.filter((set) => profile.seen.includes(set.id));
  const distribution = STAGES.map((stage) => ({
    ...stage,
    count: sets.filter((set) => set.stageId === stage.id).length,
  }))
    .filter((stage) => stage.count)
    .sort((a, b) => b.count - a.count);
  const leaders = distribution.filter((stage) => stage.count === distribution[0].count);
  const observed = {};
  for (const set of sets) observed[set.genre] = (observed[set.genre] || 0) + 1;

  const picks = upcoming
    .map((set) => {
      const favorite = profile.favorites.includes(set.id);
      const match = profile.genres.includes(set.genre);
      const familiar = leaders.some((stage) => stage.id === set.stageId);
      const score = Number(favorite) * 4 + Number(match) * 2 + Number(familiar);
      const reason = favorite
        ? 'Artistul e în favoritele tale.'
        : match
          ? 'Ai ales ' + set.genre + '.'
          : 'Ai văzut deja seturi la ' + stageById(set.stageId).name + '.';
      return { ...set, score, reason };
    })
    .filter((set) => set.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return { total: sets.length, distribution, leaders, observed, picks };
}
