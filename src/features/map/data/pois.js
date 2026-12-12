// Punctele de interes. Fiecare are id stabil, categorie și poziție (spec. §04).
//
// Câmpuri:
//   id, name, category (vezi categories.js), x, y, zoneId (zones.js)
//   lod       – 0 = vizibil mereu, 1 = zoom mediu, 2 = zoom mare (spec. §09)
//   modes     – ['festival', 'resort'] (implicit ambele) — vezi modes.js
//   confirmed – false = facilitate neconfirmată pe harta oficială; se afișează ca atare
//   queue     – { max: persoane la coadă la ocupare 100%, rate: persoane servite/min }
//   details   – conținut specific categoriei (bottom sheet)
//
// Numele locațiilor provin din legenda hărții oficiale 2026. Rating-urile,
// prețurile, programul, line-up-urile și cozile sunt FICTIVE (date demonstrative).
// Prezența operatorilor trebuie validată pentru sezonul folosit (spec. §06).

const FESTIVAL_ONLY = ['festival'];

const food = (id, name, x, y, zoneId, d, queue = { max: 30, rate: 3 }) => ({
  id, name, category: 'food', x, y, zoneId, lod: 1, queue,
  details: { hours: '12:00 – 04:00', ...d },
});

const shop = (id, name, x, y, type) => ({
  id, name, category: 'shop', x, y, zoneId: 'z-fashion', lod: 2,
  queue: { max: 8, rate: 2 },
  details: { type, rating: 4.3 + ((name.length * 7) % 6) / 10, hours: '10:00 – 02:00' },
});

export const POIS = [
  // ---------------- Muzică și entertainment ----------------
  {
    id: 'arena', name: 'NIBIRU Arena', category: 'stage', x: 768, y: 1150, zoneId: 'z-arena', lod: 0,
    details: {
      letter: 'A',
      genre: 'Hip-hop / Trap',
      description: 'Scena principală a stațiunii, cu zone VIP laterale.',
      lineup: [
        { start: 60, end: 150, artist: 'Nova Pulse (demo)', genre: 'Hip-hop', popularity: 0.5 },
        { start: 180, end: 260, artist: 'Headliner A (demo)', genre: 'Trap', popularity: 0.95 },
        { start: 300, end: 390, artist: 'Headliner B (demo)', genre: 'Hip-hop', popularity: 0.9 },
      ],
    },
  },
  {
    id: 'central-stage', name: 'NIBIRU Central Stage', category: 'stage', x: 1236, y: 430, zoneId: 'z-central', lod: 0,
    details: {
      letter: 'B',
      genre: 'House / Dance',
      description: 'A doua scenă, orientată spre promenadă și plajă.',
      lineup: [
        { start: 60, end: 150, artist: 'Lumen (demo)', genre: 'Deep house', popularity: 0.55 },
        { start: 150, end: 240, artist: 'Live Band (demo)', genre: 'Pop', popularity: 0.6 },
        { start: 330, end: 450, artist: 'Kosmo (demo)', genre: 'House', popularity: 0.8 },
      ],
    },
  },
  {
    id: 'berarie', name: 'Berăria NIBIRU by Ursus', category: 'bar', x: 222, y: 470, zoneId: 'z-berarie', lod: 1,
    queue: { max: 25, rate: 5 },
    details: { letter: 'C', rating: 4.5, price: '$$', hours: '12:00 – 04:00', description: 'Berărie cu terasă și muzică live seara.', seats: 320 },
  },
  {
    id: 'the-fool', name: 'The Fool Stand-up Comedy', category: 'show', x: 990, y: 862, zoneId: 'z-fool', lod: 1,
    details: {
      letter: 'D',
      genre: 'Stand-up',
      description: 'Spectacole de stand-up comedy în fiecare seară.',
      lineup: [
        { start: 120, end: 180, artist: 'Open mic (demo)', genre: 'Stand-up' },
        { start: 210, end: 270, artist: 'Show principal (demo)', genre: 'Stand-up' },
      ],
    },
  },
  {
    id: 'piateta', name: 'Piațeta NIBIRU', category: 'music', x: 975, y: 760, zoneId: 'z-piateta', lod: 0,
    details: {
      letter: 'V',
      genre: 'House',
      description: 'DJ Corner în aer liber, în centrul promenadei. Activitate spontană.',
      lineup: [
        { start: 90, end: 180, artist: 'DJ Corner — Vela', genre: 'House' },
        { start: 360, end: 470, artist: 'Promenade Party — Orbit Crew', genre: 'House' },
      ],
    },
  },
  {
    id: 'the-bus', name: 'The Bus', category: 'music', x: 440, y: 676, zoneId: 'z-thebus', lod: 1,
    details: { letter: 'T', genre: 'Hip-hop old-school', description: 'Music spot într-un autobuz transformat în DJ booth.',
      lineup: [{ start: 120, end: 300, artist: 'Vinyl set (demo)', genre: 'Hip-hop' }] },
  },
  {
    id: 'eclipse', name: 'Eclipse Music Spot', category: 'music', x: 520, y: 560, zoneId: 'z-eclipse', lod: 1,
    details: { letter: 'R', genre: 'Afro house', description: 'Music spot mic, între terenurile de sport și promenadă.',
      lineup: [{ start: 180, end: 360, artist: 'Eclipse Residents (demo)', genre: 'Afro house' }] },
  },
  {
    id: 'space-theatre', name: 'NIBIRU Space Theatre', category: 'show', x: 952, y: 712, zoneId: 'z-piateta', lod: 1,
    details: { letter: 'I', genre: 'Proiecții imersive', description: 'Dom cu proiecții 360° despre sistemul solar.',
      lineup: [{ start: 0, end: 480, artist: 'Proiecție la fiecare 30 min', genre: 'Imersiv' }] },
  },

  // ---------------- Gastronomie ----------------
  food('japanos', 'Japanos', 740, 664, 'z-food', { cuisine: 'Asiatică', price: '$$', rating: 4.7, seats: 40, description: 'Sushi, poke și bao.' }),
  food('pizza-mafia', 'Pizza Mafia', 658, 596, 'z-food', { cuisine: 'Pizza', price: '$', rating: 4.5, seats: 30, description: 'Pizza napoletană la felie.' }, { max: 28, rate: 4 }),
  food('dabo', 'Dabo Doner', 842, 560, 'z-food', { cuisine: 'Doner', price: '$', rating: 4.4, seats: 20, description: 'Doner kebab și wrap-uri.' }, { max: 36, rate: 2.5 }),
  food('dominos', 'Domino’s Pizza', 632, 504, 'z-prom-n', { cuisine: 'Pizza', price: '$', rating: 4.6, seats: 24, description: 'Pizza clasică, livrare rapidă la tejghea.' }, { max: 44, rate: 2 }),
  food('kfc', 'KFC', 868, 580, 'z-food', { cuisine: 'Fast-food', price: '$', rating: 4.2, seats: 40, description: 'Pui crispy și meniuri.' }, { max: 40, rate: 4 }),
  food('taco-bell', 'Taco Bell', 906, 572, 'z-food', { cuisine: 'Mexicană', price: '$', rating: 4.3, seats: 30, description: 'Tacos, burritos, nachos.' }),
  food('burgr', 'Burgr Factory', 668, 406, 'z-food-north', { cuisine: 'Burgeri', price: '$$', rating: 4.6, seats: 26, description: 'Smash burgers.' }, { max: 32, rate: 2.5 }),
  food('nikos', 'Nikos Greek Taverna', 638, 406, 'z-food-north', { cuisine: 'Grecească', price: '$$', rating: 4.5, seats: 36, description: 'Gyros, souvlaki, salate.' }),
  food('la-mici', 'La Mici', 834, 406, 'z-food-north', { cuisine: 'Românească', price: '$', rating: 4.6, seats: 50, description: 'Mici, cârnați, cartofi.' }, { max: 38, rate: 5 }),
  food('sea-you', 'Sea You Noodles', 944, 406, 'z-food-north', { cuisine: 'Asiatică', price: '$$', rating: 4.4, seats: 20, description: 'Noodles și wok.' }),
  food('meat-inc', 'Meat Inc', 1063, 643, 'z-food-arc', { cuisine: 'Grill', price: '$$$', rating: 4.7, seats: 30, description: 'Steak sandwich și BBQ.' }, { max: 24, rate: 1.8 }),
  food('pokka', 'Pokka Churros', 1094, 673, 'z-food-arc', { cuisine: 'Desert', price: '$', rating: 4.8, seats: 0, description: 'Churros cu sosuri.' }, { max: 22, rate: 4 }),
  food('vitium', 'Vitium Burgers', 1043, 788, 'z-food-arc', { cuisine: 'Burgeri', price: '$$', rating: 4.5, seats: 24, description: 'Burgeri cu vită maturată.' }),
  food('galactic', 'Galactic Popcorn', 470, 402, 'z-fun', { cuisine: 'Snacks', price: '$', rating: 4.3, seats: 0, description: 'Popcorn colorat și vată de zahăr.' }, { max: 18, rate: 5 }),

  // ---------------- Baruri și cafenele ----------------
  { id: 'bar-arena-w', name: 'Bar Arena Vest', category: 'bar', x: 655, y: 958, zoneId: 'z-arena', lod: 1, queue: { max: 45, rate: 6 },
    details: { rating: 4.2, price: '$$', hours: '18:00 – 04:00', description: 'Bar lângă intrarea vestică în arenă.' } },
  { id: 'bar-arena-vip', name: 'Bar VIP Arena', category: 'bar', x: 875, y: 1060, zoneId: 'z-arena', lod: 2, modes: FESTIVAL_ONLY, queue: { max: 12, rate: 4 },
    details: { rating: 4.6, price: '$$$', hours: '18:00 – 04:00', description: 'Acces doar cu brățară VIP.', restricted: 'VIP' } },
  { id: 'bar-promenada', name: 'Bar Promenadă', category: 'bar', x: 1048, y: 466, zoneId: 'z-prom-ne', lod: 1, queue: { max: 30, rate: 5 },
    details: { rating: 4.4, price: '$$', hours: '12:00 – 04:00', description: 'Cocktailuri lângă Central Stage.' } },
  { id: 'bar-est', name: 'Ursus Sports Bar', category: 'bar', x: 1172, y: 592, zoneId: 'z-prom-e', lod: 1, queue: { max: 26, rate: 4 },
    details: { rating: 4.3, price: '$$', hours: '12:00 – 04:00', description: 'Bere la draft și ecrane mari.' } },
  { id: 'altos', name: 'Altos Bar', category: 'bar', x: 790, y: 592, zoneId: 'z-food', lod: 2, queue: { max: 20, rate: 4 },
    details: { rating: 4.5, price: '$$', hours: '16:00 – 04:00', description: 'Bar de cocktailuri în Food Corner.' } },
  { id: 'pick-up', name: 'Pick Up Coffee', category: 'cafe', x: 1037, y: 693, zoneId: 'z-food-arc', lod: 2, queue: { max: 14, rate: 3 },
    details: { rating: 4.6, price: '$', hours: '08:00 – 02:00', description: 'Cafea de specialitate și limonadă.' } },
  { id: 'book-zone', name: 'Book Zone + Cafenea', category: 'cafe', x: 720, y: 522, zoneId: 'z-prom-n', lod: 2, queue: { max: 10, rate: 2 },
    details: { rating: 4.8, price: '$', hours: '10:00 – 00:00', description: 'Cafenea liniștită cu librărie.' } },

  // ---------------- Shopping ----------------
  { id: 'lidl', name: 'Lidl', category: 'shop', x: 1318, y: 558, zoneId: 'z-lidl', lod: 1, queue: { max: 40, rate: 6 },
    details: { type: 'Supermarket', rating: 4.4, hours: '08:00 – 02:00', description: 'Supermarket cu produse de bază, apă și snacks.' } },
  shop('fs-porc', 'PORC', 1213, 640, 'Haine'),
  shop('fs-neovista', 'Neovista', 1213, 730, 'Ochelari'),
  shop('fs-ice', 'Ice Concept', 1213, 820, 'Accesorii'),
  shop('fs-party', 'Party Shop', 1213, 910, 'Merchandise'),
  shop('fs-urban', 'Urban Brands', 1213, 1000, 'Haine'),

  // ---------------- Distracție și relaxare ----------------
  { id: 'hype-play', name: 'Hype Play', category: 'gaming', x: 1005, y: 1063, zoneId: 'z-hype', lod: 1, queue: { max: 50, rate: 5 },
    details: { letter: 'E', price: '25 – 60 lei', rating: 4.6, restrictions: 'Unele jocuri: minim 1,20 m', status: 'operational', description: 'Arcade, simulatoare și zone de joacă interactive.' } },
  { id: 'amusement-park', name: 'Parc de distracții', category: 'attraction', x: 420, y: 352, zoneId: 'z-fun', lod: 1, queue: { max: 60, rate: 6 },
    details: { letter: 'F', price: '20 – 40 lei / tură', rating: 4.5, restrictions: 'Roller coaster: minim 1,30 m', status: 'operational', description: 'Carusele, roller coaster și atracții pentru familii.' } },
  { id: 'planet-museum', name: 'Muzeul Planetelor', category: 'attraction', x: 533, y: 898, zoneId: 'z-planets', lod: 1, queue: { max: 15, rate: 6 },
    details: { letter: 'G', price: 'Gratuit', rating: 4.7, restrictions: 'Fără restricții', status: 'operational', description: 'Parc tematic cu planetele sistemului solar la scară.' } },
  { id: 'ferris-wheel', name: 'Roata panoramică', category: 'attraction', x: 370, y: 668, zoneId: 'z-thebus', lod: 1, queue: { max: 40, rate: 4 },
    details: { letter: 'H', price: '30 lei', rating: 4.8, restrictions: 'Copiii sub 12 ani doar însoțiți', status: 'operational', description: 'Priveliște peste stațiune și mare.' } },
  { id: 'zipline', name: 'Tiroliana Lidl', category: 'attraction', x: 618, y: 778, zoneId: 'z-alley-j', lod: 1, queue: { max: 25, rate: 1.5 },
    details: { letter: 'J', price: '35 lei', rating: 4.6, restrictions: 'Greutate 30 – 110 kg', status: 'operational', description: 'Tiroliană peste aleea centrală.' } },
  { id: 'reptile', name: 'Expo Reptile', category: 'attraction', x: 358, y: 733, zoneId: 'z-planets', lod: 2, queue: { max: 12, rate: 3 },
    details: { letter: 'L', price: '20 lei', rating: 4.2, restrictions: 'Fără restricții', status: 'operational', description: 'Expoziție de reptile.' } },
  { id: 'basket', name: 'Teren de baschet', category: 'sport', x: 583, y: 548, zoneId: 'z-sport', lod: 2,
    details: { letter: 'O', price: 'Gratuit', restrictions: 'Rezervare la help desk', status: 'operational', description: 'Teren 3×3.' } },
  { id: 'padel', name: 'Terenuri de padel', category: 'sport', x: 650, y: 548, zoneId: 'z-sport', lod: 2, queue: { max: 8, rate: 0.3 },
    details: { letter: 'P', price: '80 lei / oră', restrictions: 'Rezervare', status: 'operational', description: 'Două terenuri de padel.' } },
  { id: 'roller', name: 'Roller Rink', category: 'sport', x: 210, y: 655, zoneId: 'z-berarie', lod: 1, queue: { max: 20, rate: 2 },
    details: { letter: 'Q', price: '30 lei', restrictions: 'Echipament inclus', status: 'operational', description: 'Patinoar cu role.' } },
  { id: 'quiet-park', name: 'Parcul Planetelor — zonă de relaxare', category: 'quiet', x: 150, y: 960, zoneId: 'z-park', lod: 1,
    details: { description: 'Peluze umbrite, departe de scene. Ideal pentru pauze.' } },
  { id: 'quiet-lawns', name: 'Peluzele centrale', category: 'quiet', x: 760, y: 840, zoneId: 'z-lawns', lod: 1,
    details: { description: 'Iarbă și bănci între Food Corner și arenă.' } },

  // ---------------- Toalete ----------------
  { id: 'wc-nw', name: 'Toalete Nord-Vest', category: 'wc', x: 119, y: 479, zoneId: 'z-wc-nw', lod: 1, queue: { max: 14, rate: 3 },
    details: { type: 'Mixt', accessible: true, supplies: { water: true, soap: true }, cleanEvery: 40, cleanOffset: 5 } },
  { id: 'wc-north', name: 'Toalete Promenadă', category: 'wc', x: 993, y: 403, zoneId: 'z-wc-north', lod: 1, queue: { max: 18, rate: 3.5 },
    details: { type: 'F / B separat', accessible: true, supplies: { water: true, soap: true }, cleanEvery: 35, cleanOffset: 12 } },
  { id: 'wc-arena', name: 'Toalete Arena', category: 'wc', x: 896, y: 990, zoneId: 'z-wc-arena', lod: 1, queue: { max: 22, rate: 3 },
    details: { type: 'F / B separat', accessible: false, supplies: { water: true, soap: null }, cleanEvery: 45, cleanOffset: 20 } },

  // ---------------- Servicii și infrastructură ----------------
  { id: 'first-aid', name: 'Spital / Prim ajutor', category: 'firstAid', x: 122, y: 637, zoneId: 'z-berarie', lod: 0,
    details: { description: 'Asistență medicală permanentă. În urgențe urmați indicațiile personalului.', hours: 'Non-stop' } },
  { id: 'help-desk', name: 'Help Desk', category: 'info', x: 1212, y: 660, zoneId: 'z-prom-e', lod: 1,
    details: { description: 'Informații, obiecte pierdute, rezervări terenuri.', hours: '10:00 – 03:00' } },
  { id: 'gate-nw', name: 'Acces Rapid Nord-Vest', category: 'entrance', x: 88, y: 296, zoneId: 'z-gate-nw', lod: 0, queue: { max: 120, rate: 25 },
    details: { description: 'Intrare și ieșire dinspre camping, gară și parcare.', hours: 'Non-stop' } },
  { id: 'gate-se', name: 'Acces Rapid Sud-Est', category: 'entrance', x: 1296, y: 1188, zoneId: 'z-gate-se', lod: 0, queue: { max: 120, rate: 25 },
    details: { description: 'Intrare și ieșire dinspre Costinești și plajă.', hours: 'Non-stop' } },
  { id: 'wristband', name: 'Ridicare brățări', category: 'wristband', x: 150, y: 340, zoneId: 'z-gate-nw', lod: 1, modes: FESTIVAL_ONLY, queue: { max: 160, rate: 12 },
    details: { description: 'Schimbă biletul pe brățara festivalului. Ai nevoie de buletin și codul QR.', hours: '12:00 – 02:00' } },
  { id: 'topup-nw', name: 'Top-up Nord', category: 'topup', x: 262, y: 322, zoneId: 'z-gate-nw', lod: 2, queue: { max: 20, rate: 4 },
    details: { description: 'Încarcă brățara cashless.', hours: '12:00 – 04:00' } },
  { id: 'topup-e', name: 'Top-up Promenadă', category: 'topup', x: 980, y: 452, zoneId: 'z-prom-ne', lod: 2, queue: { max: 20, rate: 4 },
    details: { description: 'Încarcă brățara cashless.', hours: '12:00 – 04:00' } },
  { id: 'locker', name: 'Locker — Fanbox', category: 'locker', x: 162, y: 384, zoneId: 'z-gate-nw', lod: 2,
    details: { description: 'Dulapuri pentru bagaje și încărcare telefoane (în funcție de disponibilitate).', hours: '12:00 – 04:00' } },
  { id: 'police', name: 'Poliție (MAI)', category: 'security', x: 1215, y: 1087, zoneId: 'z-fashion', lod: 2,
    details: { description: 'Punct de ordine publică.', hours: 'Non-stop' } },
  { id: 'vip-arena', name: 'Zonă VIP Arena', category: 'vip', x: 644, y: 1040, zoneId: 'z-arena', lod: 2, modes: FESTIVAL_ONLY,
    details: { description: 'Acces restricționat — doar brățări VIP.', restricted: 'VIP' } },
  { id: 'camping', name: 'Camping', category: 'camping', x: 420, y: 130, zoneId: 'z-gate-nw', lod: 1, modes: FESTIVAL_ONLY,
    details: { description: 'Zona de camping a festivalului, cu acces prin Acces Rapid Nord-Vest.' } },
  { id: 'parking', name: 'Parcare', category: 'parking', x: -200, y: 60, zoneId: 'z-gate-nw', lod: 1,
    details: { description: 'Parcare la vest de calea ferată.' } },
  { id: 'bus', name: 'Stație NIBIRU Vest', category: 'transport', x: -150, y: 300, zoneId: 'z-gate-nw', lod: 1, transport: 'bus',
    details: { description: 'Autobuze NIBIRU spre Tuzla – Constanța și shuttle-ul de la parcare.' } },
  { id: 'train', name: 'Gara Costinești', category: 'transport', x: -156, y: 1294, zoneId: 'z-gate-nw', lod: 0, transport: 'train',
    details: { description: 'Gara de pe linia Constanța – Mangalia. Programul real se confirmă cu operatorul.' } },
  { id: 'bus-se', name: 'Stație NIBIRU Sud-Est', category: 'transport', x: 1330, y: 1316, zoneId: 'z-gate-se', lod: 1, transport: 'bus',
    details: { description: 'Autobuze NIBIRU spre Costinești Centru.' } },

  // Puncte de întâlnire sugerate de aplicație (virtuale, nu instalații fizice)
  { id: 'meet-circle', name: 'Punct de întâlnire — Rondul Planetelor', category: 'meeting', x: 352, y: 852, zoneId: 'z-planets', lod: 1, virtual: true,
    details: { description: 'Rondul central din Parcul Planetelor. Ușor de găsit, rar aglomerat.' } },
  { id: 'meet-ferris', name: 'Punct de întâlnire — Rondul de Vest', category: 'meeting', x: 313, y: 615, zoneId: 'z-thebus', lod: 1, virtual: true,
    details: { description: 'Rondul de lângă Roata panoramică.' } },
  { id: 'meet-lawn', name: 'Punct de întâlnire — Peluze', category: 'meeting', x: 818, y: 700, zoneId: 'z-lawns', lod: 1, virtual: true,
    details: { description: 'Vârful peluzelor centrale, între Food Corner și arenă.' } },
];

export const poiById = Object.fromEntries(POIS.map((p) => [p.id, p]));
