import { activityPlan } from './activities.js';
import { CONCERTS } from './concerts.js';
import { FESTIVAL, VENUES as AREAS, venueById as areaById } from './venues.js';

// Demo clock follows the feed: midway through the festival.
export const editions = [
  FESTIVAL,
  'Electric Castle 2026',
  'Electric Castle 2025',
  'Summer Well 2026',
  'Jazz in the Park 2025',
];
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
export const genres = [...new Set(CONCERTS.map((event) => event.genre))];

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
  const distribution = AREAS.map((stage) => ({
    ...stage,
    count: sets.filter((set) => set.areaId === stage.id).length,
  }))
    .filter((stage) => stage.count)
    .sort((a, b) => b.count - a.count);
  const leaders = distribution.filter((stage) => stage.count === distribution[0].count);
  const observed = {};
  for (const set of sets) observed[set.genre] = (observed[set.genre] || 0) + 1;

  const picks = CONCERTS.filter((event) => !profile.seen.includes(event.id))
    .map((set) => {
      const favorite = profile.favorites.includes(set.id);
      const match = profile.genres.includes(set.genre);
      const planned = profile.saved.includes(set.id);
      const familiar = leaders.some((stage) => stage.id === set.areaId);
      const score =
        Number(favorite) * 8 + Number(planned) * 4 + Number(match) * 2 + Number(familiar);
      const reason = favorite
        ? 'Artistul e în favoritele tale.'
        : planned
          ? 'Ai salvat acest concert în programul tău.'
          : match
            ? 'Ai ales ' + set.genre + '.'
            : 'Ai văzut deja seturi la ' + areaById(set.areaId).name + '.';
      return { ...set, score, reason };
    })
    .filter((set) => set.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return {
    activities: activityPlan(profile),
    total: sets.length,
    distribution,
    leaders,
    observed,
    picks,
  };
}
