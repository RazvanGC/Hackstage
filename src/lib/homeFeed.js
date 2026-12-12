// Home, the two lists under „Seara ta” (no React, tested in tests/homeFeed.test.mjs).
//
//   „Pentru tine”         a short row of picks: the ML recommendations mixed with what's
//                         worth doing right now (next on stage, quick food, an activity).
//   „Ce se întâmplă acum” the places where people are, filtered by category, a few at a time.

// Categories of „Ce se întâmplă acum”, in chip order. `kinds` = the place's `kind`
// (SPOTS in src/data/mock.js); anything else with a kind is food (FOOD: 'Pizza', 'Pui'…).
export const CATEGORIES = [
  { id: 'all', label: 'Toate' },
  { id: 'music', label: 'Muzică', kinds: ['DJ'] },
  { id: 'drinks', label: 'Baruri', kinds: ['Bar'] },
  { id: 'food', label: 'Mâncare' },
  { id: 'coffee', label: 'Cafenele', kinds: ['Cafenea'] },
  { id: 'shops', label: 'Magazine', kinds: ['Magazin'] },
];

export const categoryOf = (place) =>
  CATEGORIES.find((c) => c.kinds?.includes(place?.kind))?.id ?? 'food';

// Only the chips that have at least one place, „Toate” first.
export const categoriesFor = (groups) =>
  CATEGORIES.filter((c) => c.id === 'all' || groups.some((g) => categoryOf(g.place) === c.id));

export const inCategory = (groups, category) =>
  category === 'all' ? groups : groups.filter((g) => categoryOf(g.place) === category);

// How many places a category shows before „Vezi toate”: Home stays one short screen.
export const PREVIEW = 4;

// „Pentru tine”: one card per place, the most personal first, at most `limit`.
//   recs   ML picks [{ id, compatibility, area }] (useRecommendations), best first
//   ideas  what's worth doing now [{ placeId, ... }]: next concert, quick food, activities
//   skip   place ids already on screen (the current step of „Seara ta”)
// Order: the first ML pick, then ideas and picks taken in turns, so the row mixes
// „made for you” with „happening now”. Places repeat only once.
export function mergePicks(recs, ideas, { skip = [], limit = 6 } = {}) {
  const used = new Set(skip);
  const out = [];
  const add = (card) => {
    if (!card?.placeId || used.has(card.placeId) || out.length >= limit) return;
    used.add(card.placeId);
    out.push(card);
  };
  const picks = recs.map((rec) => ({ ...rec, placeId: rec.id ?? rec.areaId, source: 'rec' }));
  const now = ideas.map((idea) => ({ ...idea, source: 'idea' }));
  add(picks.shift());
  while (picks.length || now.length) {
    add(now.shift());
    add(picks.shift());
  }
  return out;
}
