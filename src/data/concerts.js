// Shared schedule for Home, Account and the Journey („Seara ta”). Genres are
// local editorial tags.
//
// date: from nibiru.net. start / end ('HH:MM', after midnight = the night
// after): only for tonight's concerts, MOCK until the real programme comes.
// tickets: 'available' | 'few' | 'soldout' for concerts with their own ticket
// (price), null / missing = unknown.
// `when` and `live` are worked out from the demo clock (src/data/demo.js).
import { toMin } from '../lib/clock.js';
import { DEMO } from './demo.js';

export const NIBIRU_URL = 'https://nibiru.net';

const LIST = [
  {
    id: 'irina-rimes',
    artist: 'Irina Rimes',
    areaId: 'promenada',
    genre: 'Pop',
    date: '2027-07-01',
    start: '21:45',
    end: '23:00',
    url: NIBIRU_URL,
  },
  {
    id: 'luis-gabriel',
    artist: 'Luis Gabriel',
    areaId: 'beraria',
    genre: 'Petrecere',
    date: '2027-07-01',
    start: '23:30',
    end: '01:00',
    price: 79,
    tickets: 'few',
    url: `${NIBIRU_URL}/berarie`,
  },
  {
    id: 'iuly-neamtu',
    artist: 'Iuly Neamțu',
    areaId: 'beraria',
    genre: 'Petrecere',
    date: '2027-07-04',
    price: 79,
    url: `${NIBIRU_URL}/berarie`,
  },
  {
    id: 'leo-balkan-fire',
    artist: 'Leo de la Roșiori',
    areaId: 'arena',
    genre: 'Petrecere',
    date: '2027-08-19',
    price: 99,
    url: NIBIRU_URL,
  },
];

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

// Tonight's concerts, with set times.
export const isTonight = (c) => c.date === DEMO.date && !!c.start;

const isLive = (c) => isTonight(c) && toMin(c.start) <= DEMO.now && DEMO.now < toMin(c.end);

// 'Acum', 'Azi · 23:30' or '4 iulie'.
function whenText(c) {
  if (isLive(c)) return 'Acum';
  if (c.date === DEMO.date) return c.start ? `Azi · ${c.start}` : 'Azi';
  const [, month, day] = c.date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

export const CONCERTS = LIST.map((c) => ({ ...c, when: whenText(c), live: isLive(c) }));
