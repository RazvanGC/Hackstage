// How good one activity is for one person at one time (Journey planner).
//
//   score = match(me, activity) × (1 − crowdPenalty(crowd at that time))
//         + exploreBonus(place not visited yet) + mealBonus(grows while hungry)
//         − walkCost − waitCost − idleCost
//
// A simple formula for now. Adriana's ML model replaces score() with the same
// inputs and output, and the planner doesn't change.
// Pure: no React, no data imports, so Node tests can use it.
import { hhmm } from '../lib/clock.js';

export const WEIGHTS = {
  base: 0.4, // everyone gets something out of any activity
  genre: 0.35, // activity genre is one of me.tastes
  likedPlace: 0.15, // liked posts from that place
  saved: 0.3, // saved the activity itself
  crowd: 0.6, // max share of the match lost when the place is full
  crowdFrom: 0.6, // crowd level where the penalty starts
  explore: 0.25, // place not visited yet this edition
  meal: 0.3, // food while the person hasn't eaten, doubled after an hour of plan without food
  walk: 0.02, // per minute on foot
  wait: 0.015, // per minute in line
  idle: 0.005, // per minute standing around before it starts
};

const FULL = 0.85;

// me.age, or birthYear and the festival year. null = unknown.
export function ageOf(me, year) {
  if (me?.age != null) return me.age;
  if (me?.birthYear && year) return year - me.birthYear;
  return null;
}

// Age group id from AGE_RULES.groups ({ id, max }, max null = no upper bound).
export function ageGroup(age, groups = []) {
  if (age == null) return null;
  return groups.find((g) => g.max == null || age <= g.max)?.id ?? null;
}

const has = (list, value) => (list instanceof Set ? list.has(value) : !!list?.includes(value));

// How much this person likes this kind of thing, regardless of time.
// me: { tastes[], likedPlaces[], saved[] }
export function match(me, activity, { group, ageRules } = {}) {
  const genre = !!activity.genres?.some((g) => has(me?.tastes, g));
  let m = WEIGHTS.base;
  if (genre) m += WEIGHTS.genre;
  if (has(me?.likedPlaces, activity.venueId)) m += WEIGHTS.likedPlace;
  if (has(me?.saved, activity.id)) m += WEIGHTS.saved;
  return m * (ageRules?.weights?.[group]?.[activity.kind] ?? 1);
}

export const crowdPenalty = (crowd) =>
  crowd <= WEIGHTS.crowdFrom ? 0 : Math.min(1, (crowd - WEIGHTS.crowdFrom) / (1 - WEIGHTS.crowdFrom)) * WEIGHTS.crowd;

// ctx: { me, crowd, walk, wait, idle, visited (Set or array of place ids), hungry,
//        hungryMin (minutes of plan so far without food), group, ageRules }
// Returns { total, parts } so the reason shown to the user can be picked from the parts.
export function score(activity, ctx) {
  const { me, crowd = 0, walk = 0, wait = 0, idle = 0, visited, hungry = false, hungryMin = 0 } = ctx;
  const parts = {
    match: match(me, activity, ctx),
    genre: !!activity.genres?.some((g) => has(me?.tastes, g)),
    saved: has(me?.saved, activity.id),
    crowd: crowdPenalty(crowd),
    explore: has(visited, activity.venueId) ? 0 : WEIGHTS.explore,
    meal: activity.kind === 'food' && hungry ? WEIGHTS.meal * (1 + Math.max(0, hungryMin) / 60) : 0,
    walk: walk * WEIGHTS.walk,
    wait: wait * WEIGHTS.wait,
    idle: idle * WEIGHTS.idle,
  };
  const total =
    parts.match * (1 - parts.crowd) + parts.explore + parts.meal - parts.walk - parts.wait - parts.idle;
  return { total, parts };
}

// First time within the next hour when the place gets full (rounded to 5 min),
// or null. Used for the reason „Se umple la 22:30”.
export function fillsAt(crowdAt, placeId, start) {
  if (crowdAt(placeId, start) >= FULL) return null;
  for (let d = 10; d <= 60; d += 10) {
    if (crowdAt(placeId, start + d) >= FULL) return Math.ceil((start + d) / 5) * 5;
  }
  return null;
}

// Short reason shown on the step card.
export function reasonFor(activity, parts, { crowd = 0, wait = 0, fills = null } = {}) {
  // Only saved concerts can be sold out in a plan: the person may already have a ticket.
  if (activity.ticket?.status === 'soldout') return 'Ai bilet? Mergi acolo';
  if (parts.saved) return 'Salvat de tine';
  if (fills != null) return `Se umple la ${hhmm(fills)}`;
  if (activity.ticket?.status === 'few') return 'Ultimele bilete';
  if (activity.kind === 'food') return wait <= 5 ? 'Coadă mică' : 'Ora de masă';
  if (parts.explore > 0) return 'Nou pentru tine';
  if (crowd <= 0.4) return 'Puțină lume';
  if (parts.genre) return 'Pe gustul tău';
  return 'Pe traseu';
}
