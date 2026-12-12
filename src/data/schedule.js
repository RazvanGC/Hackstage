// The demo evening's programme, for the Journey planner („Seara ta”).
// Plain data without images, so Node tests can import it (like venues.js).
//
// MOCK: Nibiru's full programme isn't public yet. Times, prices, ticket states
// and opening hours below are made up but plausible for 1 iulie 2027. Only the
// artists are real (Irina Rimes, Luis Gabriel), taken from CONCERTS. Replace
// with the real programme from Nibiru / Supabase keeping the same shape.
//
// Times are minutes from midnight of the evening's day; after midnight keeps
// counting (01:30 = 1530). See src/lib/clock.js.
import { toMin } from '../lib/clock.js';
import { CONCERTS, NIBIRU_URL, isTonight } from './concerts.js';

// The demo pretends it's 1 iulie 2027, 22:15 (same as the feed).
export { DEMO } from './demo.js';

const hours = (open, close) => ({ open: toMin(open), close: toMin(close) });

// Food spots on the Promenada (ids match FOOD in mock.js).
export const FOOD_IDS = ['kfc', 'tacobell', 'burgerfactory', 'trevi', 'baneasa', 'splendid', 'cartofisserie'];

// Opening hours and age limit per place. Promenada opens daily at 17:00
// (nibiru.net); the rest is mock.
// minAge: null = no limit known. TODO: de confirmat cu Nibiru
export const PLACE_INFO = {
  promenada: { hours: hours('17:00', '02:00'), minAge: null },
  beraria: { hours: hours('18:00', '02:00'), minAge: null },
  arena: { hours: hours('20:00', '04:00'), minAge: null },
  parc: { hours: hours('17:00', '00:00'), minAge: null },
  planete: { hours: hours('18:00', '01:00'), minAge: null },
  thefool: { hours: hours('19:00', '02:00'), minAge: null },
  hype: { hours: hours('16:00', '22:00'), minAge: null },
  ...Object.fromEntries(FOOD_IDS.map((id) => [id, { hours: hours('17:00', '02:00'), minAge: null }])),
};

// ticket: null = nothing to buy (pay at the counter).
// required: false = included in the Promenada base ticket.
// required: true = separate ticket, bought on nibiru.net (we only link out).
const INCLUDED = { required: false, price: null, url: null, status: null };
const ticket = (price, status, url = NIBIRU_URL) => ({ required: true, price, url, status });
const BERARIA = (status) => ticket(79, status, `${NIBIRU_URL}/berarie`);

// Fixed-time activity (concert, show).
const timed = (id, kind, venueId, title, from, to, genres, tkt, extra) => ({
  id,
  kind,
  venueId,
  title,
  start: toMin(from),
  end: toMin(to),
  durationMin: null,
  genres,
  minAge: null, // TODO: de confirmat cu Nibiru
  ticket: tkt,
  ...extra,
});

// Activity without a fixed time (ride, museum, food): any time the place is open.
const anytime = (id, kind, venueId, title, durationMin, genres, tkt, extra) => ({
  id,
  kind,
  venueId,
  title,
  start: null,
  end: null,
  durationMin,
  genres,
  minAge: null, // TODO: de confirmat cu Nibiru
  ticket: tkt,
  ...extra,
});

// Real concerts come from CONCERTS (src/data/concerts.js, shared with Home and
// Account): artist, venue, genre, set times, price, ticket state and link.
// No price = included in the base ticket.
const fromConcert = (c) => {
  const tkt = c.price ? ticket(c.price, c.tickets ?? null, c.url ?? NIBIRU_URL) : INCLUDED;
  return timed(c.id, 'concert', c.areaId, c.artist, c.start, c.end, [c.genre], tkt);
};

const CONCERTS_TONIGHT = CONCERTS.filter(isTonight).map(fromConcert);

// kind: concert | ride | show | museum | food | chill
// genres use the same words as ME.tastes and AREAS.genre.
// Concert ids match EVENTS in mock.js, so the UI can show their posters.
export const SCHEDULE = [
  ...CONCERTS_TONIGHT,

  // Promenada, Center Stage (included in the base ticket)
  timed('promenada-warmup', 'concert', 'promenada', 'DJ set pe Center Stage', '20:00', '21:30', ['Pop', 'Petrecere'], INCLUDED),
  timed('promenada-afterparty', 'concert', 'promenada', 'Afterparty pe Center Stage', '23:15', '01:30', ['Petrecere', 'Electronic'], INCLUDED),
  anytime('promenada-plimbare', 'chill', 'promenada', 'Plimbare pe Promenadă', 20, [], INCLUDED),

  // Berăria (separate ticket)
  timed('beraria-band', 'concert', 'beraria', 'Trupă live la Berărie', '21:30', '23:00', ['Petrecere'], BERARIA('available')),
  anytime('ursus', 'chill', 'beraria', 'Bere URSUS', 15, ['Petrecere'], BERARIA('few'), { alcohol: true }),

  // Arena (separate ticket)
  timed('arena-warmup', 'concert', 'arena', 'Warm-up DJ la Arena', '21:00', '23:00', ['Electronic'], ticket(49, 'available')),
  timed('arena-headliner', 'concert', 'arena', 'Headliner la Arena', '23:30', '02:00', ['Electronic'], ticket(99, 'soldout')),

  // The Fool
  timed('open-mic', 'show', 'thefool', 'Open mic', '21:30', '22:45', ['Stand-up'], ticket(40, 'available')),
  timed('standup-late', 'show', 'thefool', 'Stand-up de seară', '23:15', '00:45', ['Stand-up'], ticket(60, 'few')),

  // Parcul de distracții, Muzeul Planetelor, Hype Play
  anytime('roata', 'ride', 'parc', 'Roata de 40 m', 20, ['Distracții'], ticket(25, 'available')),
  anytime('montagne', 'ride', 'parc', 'Montagne russe', 15, ['Distracții'], ticket(25, 'available')),
  anytime('planete-tur', 'museum', 'planete', 'Turul planetelor', 30, ['Atracție'], ticket(30, 'available')),
  anytime('hype-joaca', 'ride', 'hype', 'Loc de joacă', 45, ['Copii'], ticket(40, 'available')),

  // Food: one activity per spot, titled with the spot's name in the UI.
  ...FOOD_IDS.map((id) => anytime(`food-${id}`, 'food', id, null, 20, [], null)),
];

export const activityById = (id) => SCHEDULE.find((a) => a.id === id);

// Age rules. Only data here; the planner applies whatever is configured.
// groups: max = last age in the group (null = no upper bound).
// until: latest end of the evening per group, as minutes (null = no limit).
// weights: starting preference per activity kind, until the ML model learns
// from real data (Adriana).
export const AGE_RULES = {
  groups: [
    { id: 'sub16', max: 15 },
    { id: '16-17', max: 17 },
    { id: '18-24', max: 24 },
    { id: '25-34', max: 34 },
    { id: '35+', max: null },
  ],
  alcoholMinAge: 18,
  // TODO: de confirmat cu Nibiru
  until: { sub16: null, '16-17': null, '18-24': null, '25-34': null, '35+': null },
  weights: {
    sub16: { concert: 0.9, ride: 1.4, show: 0.6, museum: 1.3, food: 1, chill: 0.8 },
    '16-17': { concert: 1.1, ride: 1.25, show: 0.8, museum: 1.1, food: 1, chill: 0.9 },
    '18-24': { concert: 1.2, ride: 1, show: 1, museum: 0.9, food: 1, chill: 1 },
    '25-34': { concert: 1.1, ride: 0.9, show: 1.15, museum: 1, food: 1, chill: 1.05 },
    '35+': { concert: 1, ride: 0.8, show: 1.15, museum: 1.15, food: 1, chill: 1.1 },
  },
};
