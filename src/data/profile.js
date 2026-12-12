import { activityPlan } from './activities.js';
import { CONCERTS } from './concerts.js';
import { FESTIVAL, VENUES as AREAS, venueById as areaById } from './venues.js';

export const editions = [
  FESTIVAL,
  'Electric Castle 2026',
  'Electric Castle 2025',
  'Summer Well 2026',
  'Jazz in the Park 2025',
];
// Genurile din profil: lista fixă (în ordinea asta), plus orice gen nou apărut în program.
// „Electronic” și „Stand-up” sunt aceleași cuvinte ca în programul serii (src/data/schedule.js).
export const genres = [
  ...new Set([
    'Pop', 'Petrecere', 'Dance', 'Electronic', 'Hip-hop', 'R&B', 'Rock', 'Alternativ', 'Latino', 'K-pop', "Retro '90", 'Stand-up',
    ...CONCERTS.map((event) => event.genre),
  ]),
];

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

export function insights(profile, events = CONCERTS) {
  const sets = events.filter((set) => profile.seen.includes(set.id));
  const distribution = AREAS.map((stage) => ({
    ...stage,
    count: sets.filter((set) => set.areaId === stage.id).length,
  }))
    .filter((stage) => stage.count)
    .sort((a, b) => b.count - a.count);
  const leaders = distribution.filter((stage) => stage.count === distribution[0].count);
  const observed = {};
  for (const set of sets) observed[set.genre] = (observed[set.genre] || 0) + 1;

  const picks = events
    .filter((event) => !event.ended && !profile.seen.includes(event.id))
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
