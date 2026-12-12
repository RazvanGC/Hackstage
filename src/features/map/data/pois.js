// Punctele de interes (spec. §04). TOATE pozițiile vin din harta oficială NIBIRU
// (data/official/venue.js): fiecare POI legat are `official` = id-ul standului din API-ul
// hărții oficiale sau id-ul clădirii (nib-xxx), iar x/y se iau EXACT de acolo la import.
//
// Câmpuri:
//   id, name, category (vezi categories.js), x, y, zoneId (zones.js, calculat automat)
//   official  – id stand (ex. 'kfc') sau clădire ('nib-117'); lipsește doar la punctele virtuale
//   lod       – 0 = vizibil mereu, 1 = zoom mediu, 2 = zoom mare (spec. §09)
//   modes     – ['festival', 'resort'] (implicit ambele) — vezi modes.js
//   confirmed – false = facilitate care NU apare pe harta oficială (ex. ridicare brățări);
//               se afișează ca atare
//   queue     – { max: persoane la coadă la ocupare 100%, rate: persoane servite/min }
//   details   – conținut specific categoriei (bottom sheet)
//
// Structură:
//   CURATED – locurile importante, cu id-uri stabile (folosite de Home, scenariu, prieteni,
//             Live Pulse) și detalii scrise de mână;
//   restul  – generate din standurile oficiale + clădirile oficiale cu nume (baruri,
//             top-up, MAI…), cu categorie mapată din legenda oficială și cozi plauzibile.
// Rating-urile, prețurile, programul, line-up-urile și cozile sunt FICTIVE (demo).
import { OFFICIAL_BUILDINGS, OFFICIAL_STANDS } from './official/venue';
import { ZONES } from './zones';

const FESTIVAL_ONLY = ['festival'];

const STAND = Object.fromEntries(OFFICIAL_STANDS.map((s) => [s.id, s]));
const BUILDING = Object.fromEntries(OFFICIAL_BUILDINGS.map((b) => [b.id, b]));
const round1 = (v) => Math.round(v * 10) / 10;
function centroid(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const k = x1 * y2 - x2 * y1;
    a += k;
    cx += (x1 + x2) * k;
    cy += (y1 + y2) * k;
  }
  return { x: round1(cx / (3 * a)), y: round1(cy / (3 * a)) };
}
// Poziția oficială a unui stand sau a unei clădiri.
function at(ref) {
  if (STAND[ref]) return { x: STAND[ref].x, y: STAND[ref].y };
  if (BUILDING[ref]) return centroid(BUILDING[ref].poly);
  throw new Error(`pois: referință oficială inexistentă ${ref}`);
}
// Zona de aglomerație: cea mai mică zonă care conține punctul, altfel cea mai apropiată margine.
function zoneFor(x, y) {
  let best = null;
  let bestScore = Infinity;
  for (const z of ZONES) {
    const d = Math.hypot(z.x - x, z.y - y);
    const score = d <= z.r ? z.r * 0.01 : d - z.r + 10;
    if (score < bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best.id;
}
// Valoare deterministă 0..1 din id (cozi / rating-uri demo stabile între porniri).
function hash01(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

const food = (id, official, name, d, queue = { max: 30, rate: 3 }, lod = 1) => ({
  id, official, name, category: 'food', lod, queue,
  details: { hours: '12:00 – 04:00', ...d },
});

// ---------------- Locurile importante (id-uri stabile) ----------------
import { SCHEDULE } from '../../../data/schedule.js';

// Programul serii e UNUL pentru toată aplicația: src/data/schedule.js (Home, „Seara ta”,
// căutare). Scenele hărții îl preiau de acolo, ca harta să nu anunțe alți artiști sau alte ore.
// Orele aplicației sunt minute de la miezul nopții; harta numără de la 18:00 (0…480).
const MAP_T0 = 18 * 60;
const onMapClock = (minute) => Math.max(0, Math.min(480, minute - MAP_T0));
const popularityOf = (a) => (a.ticket?.status === 'soldout' ? 0.95 : a.ticket?.status === 'few' ? 0.85 : a.kind === 'concert' ? 0.7 : 0.55);
const tonightAt = (venueId, genre) =>
  SCHEDULE.filter((a) => a.venueId === venueId && a.start != null)
    .sort((a, b) => a.start - b.start)
    .map((a) => ({
      start: onMapClock(a.start),
      end: onMapClock(a.end),
      artist: a.title,
      genre: a.genres?.[0] ?? genre,
      popularity: popularityOf(a),
    }));

const CURATED = [
  // Muzică și entertainment
  {
    id: 'arena', official: 'nibiru-arena', name: 'NIBIRU Arena', category: 'stage', lod: 0,
    details: {
      letter: 'A',
      genre: 'Festivaluri și concerte mari',
      description: 'Scena principală (Scena 02), cu publicul pe platoul din fața ei, Ultra VIP și BAR 16 · VIP.',
      lineup: tonightAt('arena', 'Electronic'),
    },
  },
  {
    id: 'central-stage', official: 'center-stage', name: 'NIBIRU Central Stage', category: 'stage', lod: 0,
    details: {
      letter: 'B',
      genre: 'Pop românesc',
      description: 'A doua scenă, în colțul de nord-est, cu publicul pe piațeta dinspre sud-vest.',
      lineup: tonightAt('promenada', 'Pop'),
    },
  },
  {
    id: 'berarie', official: 'beer-garden', name: 'Beer Garden by Ursus', category: 'bar', lod: 1,
    queue: { max: 25, rate: 5 },
    details: { letter: 'C', rating: 4.5, price: '$$', hours: '12:00 – 04:00', description: 'Grădina de bere cu Scena 01, șase baruri Ursus și muzică live seara.', seats: 320, lineup: tonightAt('beraria', 'Petrecere') },
  },
  {
    id: 'the-fool', official: 'the-fool', name: 'The Fool Stand-up Comedy', category: 'show', lod: 1,
    details: {
      letter: 'D',
      genre: 'Stand-up',
      description: 'Spectacole de stand-up comedy în fiecare seară.',
      lineup: tonightAt('thefool', 'Stand-up'),
    },
  },
  {
    id: 'piateta', official: 'nib-013', name: 'Love Beach (DJ Corner)', category: 'music', lod: 0,
    details: {
      letter: 'V',
      genre: 'House',
      description: 'DJ Corner în aer liber lângă The Fool, pe piațeta din centrul complexului. Activitate spontană.',
      lineup: [
        { start: 90, end: 180, artist: 'DJ Corner — Vela', genre: 'House' },
        { start: 360, end: 470, artist: 'Promenade Party — Orbit Crew', genre: 'House' },
      ],
    },
  },
  {
    id: 'the-bus', official: 'the-bus', name: 'The Bus', category: 'music', lod: 1,
    details: { letter: 'T', genre: 'Hip-hop old-school', description: 'Music spot într-un autobuz transformat în DJ booth, lângă Roata Panoramică.',
      lineup: [{ start: 120, end: 300, artist: 'Vinyl set', genre: 'Hip-hop' }] },
  },
  {
    id: 'eclipse', official: 'eclipse-music', name: 'Eclipse Music Spot', category: 'music', lod: 1,
    details: { letter: 'R', genre: 'Afro house', description: 'Music spot în Food Corner, lângă cupolele roz.',
      lineup: [{ start: 180, end: 360, artist: 'Eclipse Residents', genre: 'Afro house' }] },
  },
  {
    id: 'space-theatre', official: 'space-theater', name: 'NIBIRU Space Theater', category: 'show', lod: 1,
    details: { letter: 'I', genre: 'Proiecții imersive', description: 'Sală cu proiecții imersive despre sistemul solar, lângă Mina Square.',
      lineup: [{ start: 0, end: 480, artist: 'Proiecție la fiecare 30 min', genre: 'Imersiv' }] },
  },

  // Gastronomie (branduri cunoscute → vizibile de la zoom mediu)
  food('japanos', 'japanos', 'Japanos', { cuisine: 'Asiatică', price: '$$', rating: 4.7, seats: 40, description: 'Sushi, poke și bao.' }),
  food('pizza-mafia', 'pizza-mafia', 'Pizza Mafia', { cuisine: 'Pizza', price: '$', rating: 4.5, seats: 30, description: 'Pizza napoletană la felie.' }, { max: 28, rate: 4 }),
  food('dabo', 'dabo', 'Dabo Doner', { cuisine: 'Doner', price: '$', rating: 4.4, seats: 20, description: 'Doner kebab și wrap-uri.' }, { max: 36, rate: 2.5 }),
  food('dominos', 'domino-s', 'Domino’s Pizza', { cuisine: 'Pizza', price: '$', rating: 4.6, seats: 24, description: 'Pizza clasică, livrare rapidă la tejghea.' }, { max: 44, rate: 2 }),
  food('kfc', 'kfc', 'KFC', { cuisine: 'Fast-food', price: '$', rating: 4.2, seats: 40, description: 'Pui crispy și meniuri.' }, { max: 40, rate: 4 }),
  food('taco-bell', 'taco-bell', 'Taco Bell', { cuisine: 'Mexicană', price: '$', rating: 4.3, seats: 30, description: 'Tacos, burritos, nachos.' }),
  food('burgr', 'burgr-factory', 'Burgr Factory', { cuisine: 'Burgeri', price: '$$', rating: 4.6, seats: 26, description: 'Smash burgers.' }, { max: 32, rate: 2.5 }),
  food('nikos', 'nikos', 'Nikos Greek Taverna', { cuisine: 'Grecească', price: '$$', rating: 4.5, seats: 36, description: 'Gyros, souvlaki, salate.' }),
  food('la-mici', 'la-mici', 'La Mici', { cuisine: 'Românească', price: '$', rating: 4.6, seats: 50, description: 'Mici, cârnați, cartofi.' }, { max: 38, rate: 5 }),
  food('sea-you', 'sea-you-noodles', 'Sea You Noodles', { cuisine: 'Asiatică', price: '$$', rating: 4.4, seats: 20, description: 'Noodles și wok.' }),
  food('meat-inc', 'meat-inc', 'Meat Inc', { cuisine: 'Grill', price: '$$$', rating: 4.7, seats: 30, description: 'Steak sandwich și BBQ.' }, { max: 24, rate: 1.8 }),
  food('pokka', 'pokka', 'Pokka Churros', { cuisine: 'Desert', price: '$', rating: 4.8, seats: 0, description: 'Churros cu sosuri.' }, { max: 22, rate: 4 }),
  food('vitium', 'vitium-burgers', 'Vitium Burgers', { cuisine: 'Burgeri', price: '$$', rating: 4.5, seats: 24, description: 'Burgeri cu vită maturată.' }),
  food('galactic', 'safir-popcorn', 'Galactic Popcorn', { cuisine: 'Snacks', price: '$', rating: 4.3, seats: 0, description: 'Popcorn colorat și vată de zahăr.' }, { max: 18, rate: 5 }),
  food('splendid', 'splendid-chicken', 'Splendid Chicken', { cuisine: 'Fast-food', price: '$', rating: 4.4, seats: 20, description: 'Pui crocant și wings.' }, { max: 30, rate: 3.5 }),
  food('baneasa', 'shaormeria-baneasa', 'Shaormeria Băneasă', { cuisine: 'Shaorma', price: '$', rating: 4.6, seats: 16, description: 'Shaorma clasică, la grătar.' }, { max: 42, rate: 3 }),
  food('cartofisserie', 'cartofisserie', 'Cartofisserie', { cuisine: 'Street food', price: '$', rating: 4.5, seats: 0, description: 'Cartofi prăjiți cu sosuri.' }, { max: 26, rate: 5 }),
  food('treevi', 'treevi-bao-house', 'Treevi / Bao House', { cuisine: 'Asiatică', price: '$$', rating: 4.5, seats: 18, description: 'Bao, pizza Treevi și băuturi reci.' }),
  food('fs-porc', 'porc', 'PORC', { cuisine: 'Grill', price: '$$', rating: 4.5, seats: 20, description: 'Sandvișuri cu porc tras și BBQ.' }, { max: 24, rate: 3 }, 2),

  // Baruri și cafenele
  { id: 'bar-arena-w', official: 'house-of-glo', name: 'House of Glo', category: 'bar', lod: 1, queue: { max: 45, rate: 6 },
    details: { rating: 4.2, price: '$$', hours: '18:00 – 04:00', description: 'Bar pe latura vestică a arenei.' } },
  { id: 'bar-arena-vip', official: 'nib-010', name: 'BAR 16 · VIP', category: 'bar', lod: 2, modes: FESTIVAL_ONLY, queue: { max: 12, rate: 4 },
    details: { rating: 4.6, price: '$$$', hours: '18:00 – 04:00', description: 'Barul VIP din arenă — acces doar cu brățară VIP.', restricted: 'VIP' } },
  { id: 'bar-promenada', official: 'cocktail-bar-plus-kiss-fm', name: 'Cocktail bar + Kiss FM', category: 'bar', lod: 1, queue: { max: 30, rate: 5 },
    details: { rating: 4.4, price: '$$', hours: '12:00 – 04:00', description: 'Cocktailuri și DJ Kiss FM, între Food Arc și Central Stage.' } },
  { id: 'bar-est', official: 'ursus-sport-bar', name: 'Ursus Sports Bar', category: 'bar', lod: 1, queue: { max: 26, rate: 4 },
    details: { rating: 4.3, price: '$$', hours: '12:00 – 04:00', description: 'Bere la draft și ecrane mari, pe promenadă.' } },
  { id: 'altos', official: 'nuba-2', name: 'Altos Bar', category: 'bar', lod: 2, queue: { max: 20, rate: 4 },
    details: { rating: 4.5, price: '$$', hours: '16:00 – 04:00', description: 'Bar de cocktailuri în Food Corner.' } },
  { id: 'pick-up', official: 'pick-up-coffee', name: 'Pick Up Coffee', category: 'cafe', lod: 1, queue: { max: 14, rate: 3 },
    details: { rating: 4.6, price: '$', hours: '08:00 – 02:00', description: 'Cafea de specialitate și limonadă.' } },
  { id: 'book-zone', official: 'book-zone-plus-cafenea', name: 'Book Zone + Cafenea', category: 'cafe', lod: 2, queue: { max: 10, rate: 2 },
    details: { rating: 4.8, price: '$', hours: '10:00 – 00:00', description: 'Cafenea liniștită cu librărie.' } },

  // Shopping și beauty
  { id: 'lidl', official: 'lidl-2', name: 'Lidl', category: 'shop', lod: 1, queue: { max: 40, rate: 6 },
    details: { type: 'Supermarket', rating: 4.4, hours: '08:00 – 02:00', description: 'Supermarket cu produse de bază, apă și snacks.' } },
  { id: 'fs-neovista', official: 'neovista', name: 'Neovista', category: 'beauty', lod: 2, queue: { max: 8, rate: 1.5 },
    details: { type: 'Optică', rating: 4.5, hours: '10:00 – 02:00' } },
  { id: 'fs-ice', official: 'ice-concept', name: 'ICE Concept', category: 'shop', lod: 2, queue: { max: 8, rate: 2 },
    details: { type: 'Accesorii', rating: 4.4, hours: '10:00 – 02:00' } },
  { id: 'fs-party', official: 'party-shop', name: 'Party Shop', category: 'shop', lod: 2, queue: { max: 8, rate: 2 },
    details: { type: 'Merchandise', rating: 4.3, hours: '10:00 – 02:00' } },
  { id: 'fs-urban', official: 'secret-fashion-society', name: 'Secret Fashion Society', category: 'shop', lod: 2, queue: { max: 8, rate: 2 },
    details: { type: 'Haine', rating: 4.6, hours: '10:00 – 02:00' } },

  // Distracție și relaxare
  { id: 'hype-play', official: 'hype-play', name: 'Hype Play', category: 'gaming', lod: 1, queue: { max: 50, rate: 5 },
    details: { letter: 'E', price: '25 – 60 lei', rating: 4.6, restrictions: 'Unele jocuri: minim 1,20 m', status: 'operational', description: 'Arcade, simulatoare și zone de joacă interactive.' } },
  { id: 'amusement-park', official: 'fly-tower', name: 'Parc de distracții', category: 'attraction', lod: 1, queue: { max: 60, rate: 6 },
    details: { letter: 'F', price: '20 – 40 lei / tură', rating: 4.5, restrictions: 'Fly Tower / Enterprise: minim 1,30 m', status: 'operational', description: 'Fly Tower, Enterprise, Pendul, pista cu mașinuțe și jocuri de îndemânare.' } },
  { id: 'planet-museum', official: 'muzeul-planetelor', name: 'Muzeul Planetelor', category: 'attraction', lod: 1, queue: { max: 15, rate: 6 },
    details: { letter: 'G', price: 'Gratuit', rating: 4.7, restrictions: 'Fără restricții', status: 'operational', description: 'Parcul cu planetele sistemului solar, în vestul complexului.' } },
  { id: 'ferris-wheel', official: 'ferris-wheel', name: 'Roata Panoramică', category: 'attraction', lod: 1, queue: { max: 40, rate: 4 },
    details: { letter: 'H', price: '30 lei', rating: 4.8, restrictions: 'Copiii sub 12 ani doar însoțiți', status: 'operational', description: 'Priveliște peste stațiune și mare.' } },
  { id: 'zipline', official: 'lidl-tower', name: 'Tiroliana Lidl', category: 'attraction', lod: 1, queue: { max: 25, rate: 1.5 },
    details: { letter: 'J', price: '35 lei', rating: 4.6, restrictions: 'Greutate 30 – 110 kg', status: 'operational', description: 'Tiroliană între Lidl Tower #2 și Lidl Tower #1.' } },
  { id: 'basket', official: 'basketball-court', name: 'Teren de baschet', category: 'sport', lod: 2,
    details: { letter: 'O', price: 'Gratuit', restrictions: 'Rezervare la help desk', status: 'operational', description: 'Teren 3×3.' } },
  { id: 'padel', official: 'padel-court', name: 'Terenuri de padel', category: 'sport', lod: 2, queue: { max: 8, rate: 0.3 },
    details: { letter: 'P', price: '80 lei / oră', restrictions: 'Rezervare', status: 'operational', description: 'Două terenuri de padel.' } },
  { id: 'roller', official: 'energy-games-roller-rink', name: 'Energy Games Roller Rink', category: 'sport', lod: 1, queue: { max: 20, rate: 2 },
    details: { letter: 'Q', price: '30 lei', restrictions: 'Echipament inclus', status: 'operational', description: 'Patinoar cu role.' } },
  { id: 'quiet-park', name: 'Parcul Planetelor — zonă de relaxare', category: 'quiet', x: 165, y: 560, lod: 1,
    details: { description: 'Peluzele mari din vestul complexului, departe de scene. Ideal pentru pauze.' } },
  { id: 'quiet-lawns', name: 'Peluzele centrale', category: 'quiet', x: 630, y: 470, lod: 1,
    details: { description: 'Iarbă și bănci între Food Corner și arenă.' } },

  // Toalete (doar cele două de pe harta oficială)
  { id: 'wc-nw', official: 'nib-117', name: 'WC 1 (Nord-Vest)', category: 'wc', lod: 1, queue: { max: 14, rate: 3 },
    details: { type: 'Mixt', accessible: true, supplies: { water: true, soap: true }, cleanEvery: 40, cleanOffset: 5 } },
  { id: 'wc-north', official: 'nib-129', name: 'WC Promenadă', category: 'wc', lod: 1, queue: { max: 18, rate: 3.5 },
    details: { type: 'F / B separat', accessible: true, supplies: { water: true, soap: true }, cleanEvery: 35, cleanOffset: 12 } },

  // Servicii și infrastructură
  { id: 'first-aid', official: 'nib-095', name: 'Cort Medical', category: 'firstAid', lod: 1,
    details: { description: 'Asistență medicală permanentă. În urgențe urmați indicațiile personalului.', hours: 'Non-stop' } },
  { id: 'medical-se', official: 'medical', name: 'Medical (Poarta 2)', category: 'firstAid', lod: 1,
    details: { description: 'Punct medical lângă Poarta Acces 2.', hours: 'Non-stop' } },
  { id: 'help-desk', official: 'help-desk', name: 'Help Desk', category: 'info', lod: 1,
    details: { description: 'Informații, obiecte pierdute, rezervări terenuri.', hours: '10:00 – 03:00' } },
  { id: 'gate-nw', official: 'nib-156', name: 'Poarta Acces 1', category: 'entrance', lod: 1, queue: { max: 120, rate: 25 },
    details: { description: 'Intrarea de nord-vest, dinspre stația de autobuz, parcare și camping.', hours: 'Non-stop' } },
  { id: 'gate-se', official: 'nib-008', name: 'Poarta Acces 2', category: 'entrance', lod: 1, queue: { max: 120, rate: 25 },
    details: { description: 'Intrarea de sud-est, dinspre Costinești și plajă.', hours: 'Non-stop' } },
  { id: 'gate-arena', official: 'poarta-acces', name: 'Poarta Acces Arena', category: 'entrance', lod: 2, modes: FESTIVAL_ONLY, queue: { max: 90, rate: 20 },
    details: { description: 'Controlul de acces în NIBIRU Arena.', hours: '18:00 – 04:00' } },
  { id: 'wristband', name: 'Ridicare brățări', category: 'wristband', x: 232, y: 96, lod: 1, modes: FESTIVAL_ONLY, confirmed: false, queue: { max: 160, rate: 12 },
    details: { description: 'Schimbă biletul pe brățara festivalului, în fața Porții Acces 1. Ai nevoie de buletin și codul QR.', hours: '12:00 – 02:00' } },
  { id: 'topup-nw', official: 'nib-198', name: 'Top-up 03 (Poarta 1)', category: 'topup', lod: 2, queue: { max: 20, rate: 4 },
    details: { description: 'Încarcă brățara cashless.', hours: '12:00 – 04:00' } },
  { id: 'topup-e', official: 'nib-302', name: 'Top-up 10 (Promenada Est)', category: 'topup', lod: 2, queue: { max: 20, rate: 4 },
    details: { description: 'Încarcă brățara cashless.', hours: '12:00 – 04:00' } },
  { id: 'locker', name: 'Locker — Fanbox', category: 'locker', x: 214, y: 168, lod: 2, confirmed: false,
    details: { description: 'Dulapuri pentru bagaje și încărcare telefoane (în funcție de disponibilitate).', hours: '12:00 – 04:00' } },
  { id: 'police', official: 'nib-299', name: 'MAI (Poarta 2)', category: 'security', lod: 2,
    details: { description: 'Punct de ordine publică.', hours: 'Non-stop' } },
  { id: 'police-nw', official: 'nib-303', name: 'MAI (Poarta 1)', category: 'security', lod: 2,
    details: { description: 'Punct de ordine publică.', hours: 'Non-stop' } },
  { id: 'vip-arena', official: 'nib-009', name: 'Ultra VIP Arena', category: 'vip', lod: 2, modes: FESTIVAL_ONLY,
    details: { description: 'Acces restricționat — doar brățări VIP.', restricted: 'VIP' } },
  { id: 'camping', official: 'nib-351', name: 'Camping', category: 'camping', lod: 1, modes: FESTIVAL_ONLY,
    details: { description: 'Zona de camping a festivalului, la nord de complex, cu acces prin Poarta Acces 1.' } },
  { id: 'parking', official: 'nib-402', x: -330, y: -400, name: 'Parcare 1', category: 'parking', lod: 1,
    details: { description: 'Parcarea principală, la nord-vest, dincolo de calea ferată (intrarea dinspre complex).' } },
  { id: 'bus', official: 'nib-401', x: -150, y: -120, name: 'Stație autobuz NIBIRU', category: 'transport', lod: 1, transport: 'bus',
    details: { description: 'Autobuze NIBIRU spre Tuzla – Constanța și shuttle-ul de la parcare.' } },
  { id: 'train', name: 'Spre Gara Costinești', category: 'transport', x: -70, y: 1080, lod: 1, transport: 'train', confirmed: false,
    details: { description: 'Gara Costinești (linia Constanța – Mangalia) e la ~1 km sud de complex, de-a lungul căii ferate. Programul real se confirmă cu operatorul.' } },
  { id: 'bus-se', name: 'Stație NIBIRU Sud-Est', category: 'transport', x: 985, y: 815, lod: 1, transport: 'bus', confirmed: false,
    details: { description: 'Autobuze NIBIRU spre Costinești Centru, la ieșirea din Poarta Acces 2.' } },

  // Puncte de întâlnire sugerate de aplicație (virtuale, nu instalații fizice) — pe nodurile-reper
  { id: 'meet-circle', name: 'Punct de întâlnire — Parcul Planetelor', category: 'meeting', x: 191, y: 450, lod: 1, virtual: true,
    details: { description: 'Aleea din mijlocul Parcului Planetelor. Ușor de găsit, rar aglomerat.' } },
  { id: 'meet-ferris', name: 'Punct de întâlnire — Roata Panoramică', category: 'meeting', x: 277, y: 279, lod: 1, virtual: true,
    details: { description: 'Rondul de lângă Roata Panoramică.' } },
  { id: 'meet-lawn', name: 'Punct de întâlnire — Peluze', category: 'meeting', x: 654, y: 398, lod: 1, virtual: true,
    details: { description: 'Vârful peluzelor centrale, între Food Corner și arenă.' } },
];

// ---------------- Restul standurilor oficiale ----------------
// Entitățile "agent" / "hub" ale API-ului sunt duplicate sau grupări (fără stand propriu),
// iar câteva standuri sunt acoperite deja de un POI de mai sus.
const SKIP = new Set([
  'scena', 'scena-2', 'padel-court-2', 'grm', 'hub-nibiru', 'hub-nibiru-selly', 'ent-dubai-modish', 'ent-girl-code-nibiru',
]);
const isAgent = (s) => s.type === 'agent' || s.type === 'hub';
const KEEP_AGENTS = new Set(['ent-troll-escape']);
// Branduri cunoscute: vizibile de la zoom mediu (lod 1); restul doar la zoom mare.
const FAMOUS = new Set([
  'red-bull', 'redbull', 'tuborg', 'jagermeister', 'ursus-cooler', 'ursus-beer-station', 'ursus-remix', 'kozel',
  'emag', 'alibaba', 'oppo', 'henkel', 'bt', 'bt-mclaren', 'enterprise', 'tacobell', 'trenta-pizza', 'little-new-york',
]);
// id-uri de stand care s-ar ciocni cu un POI curat / categorii corectate manual
const ID_OVERRIDE = { lidl: 'lidl-tower-2' };
const CATEGORY_OVERRIDE = { lidl: 'attraction' };
const RENAME = { lidl: 'Lidl Tower #2', 'lidl-tower': 'Lidl Tower #1', 'seray-shaorma': 'La Bâlci', 'urban-brands': 'Urban Braids' };

function categoryFor(s) {
  const n = s.name.toLowerCase();
  switch (s.cat) {
    case 'food': return 'food';
    case 'coffee': return 'cafe';
    case 'nightlife': return 'bar';
    case 'shopping': return 'shop';
    case 'beauty': return 'beauty';
    case 'financial': return 'info';
    case 'government': return 'info';
    case 'transport': return 'entrance';
    case 'health': return /medical/.test(n) ? 'firstAid' : 'shop';
    case 'activities':
      if (/padel|court|fit|roller|skate/.test(n)) return 'sport';
      if (/gaming|lounge|hype/.test(n)) return 'gaming';
      if (/sports bar/.test(n)) return 'bar';
      return 'attraction';
    case 'entertainment':
      if (/escape|mclaren/.test(n)) return 'gaming';
      if (/the bus|eclipse/.test(n)) return 'music';
      return 'attraction';
    default: return 'attraction';
  }
}
function cuisineOf(n) {
  if (/pizza|treevi/.test(n)) return 'Pizza';
  if (/burger|burgr/.test(n)) return 'Burgeri';
  if (/shaorm|doner|kebab|gyros|bâlci|balci/.test(n)) return 'Shaorma & doner';
  if (/donut|waffle|vafe|ice cream|cannol|baklava|churros|popcorn|sweet|macaroni|panadrino/.test(n)) return 'Desert & snacks';
  if (/bbq|meat|grill|mici|porc|jambon/.test(n)) return 'Grill';
  if (/noodle|japan|bao|asia/.test(n)) return 'Asiatică';
  if (/vending|sprite|takis/.test(n)) return 'Snacks & băuturi';
  return 'Street food';
}
const QUEUE = {
  food: (r) => ({ max: Math.round(16 + r * 26), rate: Math.round((2 + r * 2.5) * 10) / 10 }),
  bar: (r) => ({ max: Math.round(18 + r * 20), rate: Math.round((4 + r * 2) * 10) / 10 }),
  cafe: (r) => ({ max: Math.round(8 + r * 8), rate: 2.5 }),
  shop: (r) => ({ max: Math.round(5 + r * 6), rate: 2 }),
  beauty: (r) => ({ max: Math.round(3 + r * 4), rate: 0.6 }),
  attraction: (r) => ({ max: Math.round(14 + r * 26), rate: Math.round((2 + r * 3) * 10) / 10 }),
  gaming: (r) => ({ max: Math.round(10 + r * 16), rate: 3 }),
  sport: () => ({ max: 8, rate: 0.4 }),
  topup: () => ({ max: 16, rate: 4 }),
};
function detailsFor(category, name, r) {
  const rating = Math.round((4.1 + r * 0.7) * 10) / 10;
  switch (category) {
    case 'food':
      return { cuisine: cuisineOf(name.toLowerCase()), price: r > 0.7 ? '$$' : '$', rating, hours: '12:00 – 04:00' };
    case 'bar':
      return { rating, price: '$$', hours: '16:00 – 04:00' };
    case 'cafe':
      return { rating, price: '$', hours: '09:00 – 02:00' };
    case 'shop':
      return { type: 'Stand de brand', rating, hours: '10:00 – 02:00' };
    case 'beauty':
      return { type: 'Beauty / styling', rating, hours: '10:00 – 02:00' };
    case 'attraction':
    case 'gaming':
    case 'sport':
      return { price: '15 – 40 lei', rating, status: 'operational' };
    case 'topup':
      return { description: 'Încarcă brățara cashless.', hours: '12:00 – 04:00' };
    default:
      return { hours: '12:00 – 04:00' };
  }
}

const curatedOfficial = new Set(CURATED.map((p) => p.official).filter(Boolean));
const fromStands = OFFICIAL_STANDS.filter(
  (s) => !curatedOfficial.has(s.id) && !SKIP.has(s.id) && (!isAgent(s) || KEEP_AGENTS.has(s.id))
).map((s) => {
  const category = CATEGORY_OVERRIDE[s.id] || categoryFor(s);
  const r = hash01(s.id);
  const q = QUEUE[category];
  return {
    id: ID_OVERRIDE[s.id] || s.id,
    official: s.id,
    name: RENAME[s.id] || s.name,
    category,
    lod: FAMOUS.has(s.id) ? 1 : 2,
    ...(q ? { queue: q(r) } : {}),
    details: detailsFor(category, s.name, r),
  };
});

// Clădiri oficiale cu nume, fără stand în API (BAR 01…16, Top-up 01…16, Gyros, Kent, Miniso…).
const BUILDING_CATEGORY = { nightlife: 'bar', food: 'food', shopping: 'shop', beauty: 'beauty', entertainment: 'attraction' };
const linkedBuildings = new Set([
  ...CURATED.map((p) => p.official).filter((o) => o && o.startsWith('nib-')),
  ...OFFICIAL_STANDS.map((s) => s.id),
]);
const fromBuildings = OFFICIAL_BUILDINGS.filter((b) => {
  if (!b.name || b.kind === 'area' || linkedBuildings.has(b.id) || (b.slug && STAND[b.slug])) return false;
  if (/^top-up/i.test(b.name)) return true;
  return !!BUILDING_CATEGORY[b.cat] && !/ursus beer garden bar|mina square|signature by g/i.test(b.name);
}).map((b) => {
  const category = /^top-up/i.test(b.name) ? 'topup' : BUILDING_CATEGORY[b.cat];
  const r = hash01(b.id);
  const q = QUEUE[category];
  return {
    id: b.id,
    official: b.id,
    name: b.name === 'Red Bull' ? 'Red Bull (Promenadă)' : b.name,
    category,
    lod: 2,
    ...(q ? { queue: q(r) } : {}),
    details: detailsFor(category, b.name, r),
  };
});

export const POIS = [...CURATED, ...fromStands, ...fromBuildings].map((p) => {
  // x/y explicite au prioritate (ex. stația de autobuz: marginea zonei oficiale, lângă alee)
  const pos = p.x !== undefined ? { x: p.x, y: p.y } : at(p.official);
  return { ...p, ...pos, zoneId: p.zoneId || zoneFor(pos.x, pos.y) };
});

export const poiById = Object.fromEntries(POIS.map((p) => [p.id, p]));

// Clădire oficială (nib-xxx) → POI-ul ei (tap pe clădire în 3D, legătura cu modelele).
export const POI_BY_BUILDING = (() => {
  const byStand = Object.fromEntries(POIS.filter((p) => p.official).map((p) => [p.official, p.id]));
  const out = {};
  for (const b of OFFICIAL_BUILDINGS) {
    const id = byStand[b.id] || (b.slug && byStand[b.slug]);
    if (id) out[b.id] = id;
  }
  return out;
})();
