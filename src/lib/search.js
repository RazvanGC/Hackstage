// Search on Home: artists, places, food and tonight's events, from the same
// data the screens already use (src/data/hooks.js). Pure functions without
// React or Expo imports, so Node tests can use them (tests/search.test.mjs).

// Romanian letters with and without diacritics match each other: „bere” finds
// „Berăria”, „sah” finds „Șah”. Explicit map (both comma and cedilla forms).
const PLAIN = { ă: 'a', â: 'a', î: 'i', ș: 's', ş: 's', ț: 't', ţ: 't', é: 'e' };

export const normalize = (text) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/[ăâîșşțţé]/g, (c) => PLAIN[c])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const words = (text) => normalize(text).split(' ').filter(Boolean);

// Sections, in the order they are shown.
export const TYPES = ['artist', 'venue', 'event', 'food'];

// Words people search with, per activity kind (SCHEDULE).
const KIND_WORDS = {
  concert: 'concert',
  show: 'spectacol',
  ride: 'distractii',
  museum: 'muzeu',
  food: 'mancare',
  chill: '',
};

// Everything that can be found: { key, type, id, title, keywords[], minAge, ref }.
// ref is the original object, for the result row.
//   events     useEvents()     concerts: artist, area, genre, ended
//   areas      useAreas()      venues: name, genre, vibe, nowPlaying
//   food       useFood()       food spots: name, kind
//   schedule   useSchedule()   tonight's activities (concerts with an artist are already in `events`)
//   festivals  useFestivals()  festivals at the Arena
//   places     usePlaces()     minAge per place
//   ageRules   useAgeRules()   alcoholMinAge
export function buildIndex({ events = [], areas = [], food = [], schedule = [], festivals = [], places = [], ageRules = {} }) {
  const placeAge = new Map(places.map((p) => [p.id, p.minAge ?? 0]));
  const nameOf = new Map([...areas, ...food].map((p) => [p.id, p.name]));
  const artists = new Set(events.map((e) => e.id));
  const ageFor = (minAge, placeId, alcohol) =>
    Math.max(minAge ?? 0, placeAge.get(placeId) ?? 0, alcohol ? ageRules.alcoholMinAge ?? Infinity : 0);
  const entry = (type, id, title, keywords, minAge, ref) => ({
    key: `${type}:${id}`,
    type,
    id,
    title,
    keywords: keywords.filter(Boolean),
    minAge,
    ref,
  });

  return [
    ...events
      .filter((e) => !e.ended)
      .map((e) =>
        entry('artist', e.id, e.artist, ['concert', e.genre, e.area?.name ?? nameOf.get(e.areaId)], ageFor(e.minAge, e.areaId), e)
      ),
    ...areas.map((a) => entry('venue', a.id, a.name, [a.genre, a.vibe, a.nowPlaying], ageFor(a.minAge, a.id), a)),
    ...schedule
      .filter((a) => a.kind !== 'food' && a.title && !artists.has(a.id))
      .map((a) =>
        entry(
          'event',
          a.id,
          a.title,
          [KIND_WORDS[a.kind], ...(a.genres ?? []), nameOf.get(a.venueId)],
          ageFor(a.minAge, a.venueId, a.alcohol),
          a
        )
      ),
    ...festivals.map((f) => entry('event', f.id, f.name, ['festival', nameOf.get('arena'), f.dates], 0, f)),
    ...food.map((f) => entry('food', f.id, f.name, ['mancare', f.kind], ageFor(f.minAge, f.id), f)),
  ];
}

// How well one query word matches an entry; lower is better, null = no match.
// 0 the title starts with it, 1 a title word does, 2 inside the title,
// 3 a keyword word starts with it, 4 inside a keyword.
function rank(token, title, keywords) {
  if (title.startsWith(token)) return 0;
  if (title.split(' ').some((w) => w.startsWith(token))) return 1;
  if (title.includes(token)) return 2;
  if (keywords.some((k) => k.split(' ').some((w) => w.startsWith(token)))) return 3;
  if (keywords.some((k) => k.includes(token))) return 4;
  return null;
}

// Unknown age only sees what has no age limit (like the planner).
const oldEnough = (e, age) => !e.minAge || (age != null && age >= e.minAge);

// Entries matching every word of the query, best first, grouped by type:
// [{ type, items: [entry] }] in TYPES order, empty types left out.
export function search(index, query, { age = null } = {}) {
  const tokens = words(query);
  if (!tokens.length) return [];
  const found = [];
  index.forEach((e, order) => {
    if (!oldEnough(e, age)) return;
    const title = normalize(e.title);
    const keywords = e.keywords.map(normalize);
    let total = 0;
    for (const token of tokens) {
      const r = rank(token, title, keywords);
      if (r == null) return;
      total += r;
    }
    found.push({ e, total, order });
  });
  found.sort((a, b) => a.total - b.total || a.order - b.order);
  return TYPES.map((type) => ({ type, items: found.filter((f) => f.e.type === type).map((f) => f.e) })).filter(
    (s) => s.items.length
  );
}
