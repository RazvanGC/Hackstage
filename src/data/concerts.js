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

  // ---- Sezonul 2027 (24 iunie – 5 septembrie) -------------------------------------
  // „anunțat” = în programul public NIBIRU 2027. Restul sunt artiști care au cântat la
  // NIBIRU în vara 2026 (Center Stage, Berărie, festivalurile din Arena), puși pe date
  // plauzibile pentru demo. Fără ore: doar concertele din seara demo au start / end.
  // price = „de la” (bilet sau abonament de festival); fără price = inclus în accesul pe Promenadă.

  // Center Stage (Promenadă), seară de seară la 22:00
  { id: 'alex-velea', artist: 'Alex Velea', areaId: 'promenada', genre: 'Pop', date: '2027-07-04', url: NIBIRU_URL }, // anunțat (duminicile)
  { id: 'smiley', artist: 'Smiley', areaId: 'promenada', genre: 'Pop', date: '2027-07-05', url: NIBIRU_URL }, // anunțat (lunile)
  { id: 'theo-rose', artist: 'Theo Rose', areaId: 'promenada', genre: 'Pop', date: '2027-07-07', url: NIBIRU_URL }, // anunțat (miercurile)
  { id: 'delia', artist: 'Delia', areaId: 'promenada', genre: 'Pop', date: '2027-07-10', url: NIBIRU_URL },
  { id: 'carlas-dreams', artist: "Carla's Dreams", areaId: 'promenada', genre: 'Alternativ', date: '2027-07-11', url: NIBIRU_URL },
  { id: 'the-motans', artist: 'The Motans', areaId: 'promenada', genre: 'Alternativ', date: '2027-07-14', url: NIBIRU_URL },
  { id: 'inna', artist: 'INNA', areaId: 'promenada', genre: 'Dance', date: '2027-07-31', url: NIBIRU_URL },

  // Berăria NIBIRU (1.000 de locuri, bilet separat)
  { id: 'bdlp', artist: 'B.D.L.P.', areaId: 'beraria', genre: 'Hip-hop', date: '2027-07-08', price: 59, url: `${NIBIRU_URL}/berarie` },
  { id: 'holograf', artist: 'Holograf', areaId: 'beraria', genre: 'Rock', date: '2027-07-09', price: 99, url: `${NIBIRU_URL}/berarie` },
  { id: 'connect-r', artist: 'Connect-R', areaId: 'beraria', genre: 'Hip-hop', date: '2027-08-06', price: 79, url: `${NIBIRU_URL}/berarie` },
  { id: 'coma', artist: 'Coma', areaId: 'beraria', genre: 'Rock', date: '2027-08-15', price: 69, url: `${NIBIRU_URL}/berarie` },

  // NIBIRU Arena: capetele de afiș ale festivalurilor
  { id: 'lucenzo', artist: 'Lucenzo', festival: 'galaxia', areaId: 'arena', genre: 'Latino', date: '2027-07-16', price: 499, url: `${NIBIRU_URL}/galaxia` }, // anunțat (GALAXIA, 15–18 iulie)
  { id: 'charlotte-de-witte', artist: 'Charlotte de Witte', festival: 'nebula-x', areaId: 'arena', genre: 'Electronic', date: '2027-07-23', price: 199, url: NIBIRU_URL },
  { id: 'black-coffee', artist: 'Black Coffee', festival: 'nebula-x', areaId: 'arena', genre: 'Electronic', date: '2027-07-24', price: 199, url: NIBIRU_URL },
  { id: 'taemin', artist: 'TAEMIN', festival: 'kpop-days', areaId: 'arena', genre: 'K-pop', date: '2027-08-07', price: 249, url: NIBIRU_URL },
  { id: 'haddaway', artist: 'Haddaway', festival: 'stardust', areaId: 'arena', genre: "Retro '90", date: '2027-08-13', price: 199, url: NIBIRU_URL }, // anunțat (STARDUST, 13–15 august)
  { id: 'dr-alban', artist: 'Dr. Alban', festival: 'stardust', areaId: 'arena', genre: "Retro '90", date: '2027-08-14', price: 199, url: NIBIRU_URL }, // anunțat
  { id: 'iris', artist: 'IRIS', festival: 'rockdays', areaId: 'arena', genre: 'Rock', date: '2027-08-21', price: 149, url: NIBIRU_URL },
  { id: 'phoenix', artist: 'Phoenix', festival: 'rockdays', areaId: 'arena', genre: 'Rock', date: '2027-08-22', price: 149, url: NIBIRU_URL },
  { id: 'robin-thicke', artist: 'Robin Thicke', festival: 'retrograde', areaId: 'arena', genre: 'R&B', date: '2027-08-28', price: 449, url: NIBIRU_URL }, // anunțat (RETROGRADE, 27–29 august)
].sort((a, b) => a.date.localeCompare(b.date)); // în ordinea datei (sortare stabilă)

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
