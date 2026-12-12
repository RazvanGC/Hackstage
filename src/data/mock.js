<<<<<<< Updated upstream
// Mock data shaped like what Supabase + the ML service will return.
// Screens read it through src/data/hooks.js, so swapping in the real backend
// only means changing the hooks.
//
// Real (nibiru.net, Nibiru's app, press from 2026): venues and their photos,
// restaurant brands, concerts, festivals, ticket links, Promenada access rules.
// Images in assets/nibiru are cropped from app screenshots — swap in originals.
// Made up: people, posts, comments, crowd numbers, queue times, map x/y.
// The draft pretends it's 1 iulie 2027, ~22:15.
import { FESTIVAL, venueName } from './venues';

export { FESTIVAL };

const img = (id) => `https://images.unsplash.com/photo-${id}?w=900&q=75&auto=format&fit=crop`;
const avatar = (n) => `https://i.pravatar.cc/150?img=${n}`;

export const NIBIRU_URL = 'https://nibiru.net';

export const ME = {
  id: 'me',
  name: 'Alexis P.',
  firstName: 'Alexis',
  handle: '@alexis',
  avatar: avatar(5),
  tastes: ['Pop', 'Petrecere'], // learned by the ML model from the user's activity
};

// Official account. Nibiru's own cameras post as this account (live per venue).
export const NIBIRU = {
  id: 'nibiru',
  name: 'Nibiru',
  handle: '@nibiru',
  avatar: require('../../assets/nibiru/logo.png'),
  official: true,
};

const U = {
  andreea: { id: 'andreea', name: 'Andreea M.', handle: '@andreea.m', avatar: avatar(47) },
  ioana: { id: 'ioana', name: 'Ioana P.', handle: '@ioanap', avatar: avatar(32) },
  vlad: { id: 'vlad', name: 'Vlad Ionescu', handle: '@vladi', avatar: avatar(12) },
  radu: { id: 'radu', name: 'Radu C.', handle: '@raducc', avatar: avatar(59) },
  maria: { id: 'maria', name: 'Maria D.', handle: '@maria.dum', avatar: avatar(44) },
  tudor: { id: 'tudor', name: 'Tudor S.', handle: '@tudors', avatar: avatar(14) },
  bianca: { id: 'bianca', name: 'Bianca L.', handle: '@bia.l', avatar: avatar(26) },
  cosmin: { id: 'cosmin', name: 'Cosmin R.', handle: '@cosminr', avatar: avatar(53) },
};

// Nibiru's venues (nibiru.net/locations).
// crowd:    0–1 snapshots every 10 min, last value = now  (Supabase, from location pings)
// forecast: predicted crowd in 30 / 60 min               (ML model)
// x / y:    position on the venue map, viewBox 390 × 540 (map team)
export const AREAS = [
  {
    id: 'promenada',
    name: venueName('promenada'),
    genre: 'Pop',
    vibe: 'Concert',
    nowPlaying: 'Irina Rimes pe Center Stage',
    walkMin: 2,
    x: 190,
    y: 300,
    crowd: [0.42, 0.5, 0.58, 0.66, 0.74, 0.8, 0.86],
    forecast: { 30: 0.93, 60: 0.78 },
    cover: require('../../assets/nibiru/promenada.jpg'),
  },
  {
    id: 'beraria',
    name: venueName('beraria'),
    genre: 'Petrecere',
    vibe: 'Live',
    nowPlaying: 'Luis Gabriel urcă la 23:30',
    walkMin: 3,
    x: 280,
    y: 220,
    crowd: [0.35, 0.38, 0.44, 0.5, 0.55, 0.6, 0.63],
    forecast: { 30: 0.74, 60: 0.92 },
    cover: require('../../assets/nibiru/beraria.jpg'),
  },
  {
    id: 'arena',
    name: venueName('arena'),
    genre: 'Electronic',
    vibe: 'Club',
    nowPlaying: 'DJ set',
    walkMin: 9,
    x: 120,
    y: 110,
    crowd: [0.3, 0.32, 0.31, 0.34, 0.36, 0.38, 0.4],
    forecast: { 30: 0.45, 60: 0.56 },
    cover: require('../../assets/nibiru/arena.jpg'),
  },
  {
    id: 'parc',
    name: venueName('parc'),
    genre: 'Distracții',
    vibe: 'Adrenalină',
    nowPlaying: 'Roata de 40 m',
    walkMin: 5,
    x: 300,
    y: 420,
    crowd: [0.62, 0.6, 0.56, 0.52, 0.5, 0.47, 0.45],
    forecast: { 30: 0.42, 60: 0.36 },
    cover: require('../../assets/nibiru/parc-distractii.jpg'),
  },
  {
    id: 'planete',
    name: venueName('planete'),
    genre: 'Atracție',
    vibe: 'Chill',
    nowPlaying: 'Planetele sunt iluminate',
    walkMin: 6,
    x: 90,
    y: 440,
    crowd: [0.6, 0.55, 0.5, 0.44, 0.38, 0.33, 0.29],
    forecast: { 30: 0.24, 60: 0.2 },
    cover: require('../../assets/nibiru/muzeul-planetelor.jpg'),
  },
  {
    id: 'thefool',
    name: venueName('thefool'),
    genre: 'Stand-up',
    vibe: 'Comedy',
    nowPlaying: 'Open mic',
    walkMin: 4,
    x: 230,
    y: 360,
    crowd: [0.2, 0.25, 0.3, 0.38, 0.45, 0.5, 0.55],
    forecast: { 30: 0.7, 60: 0.6 },
    cover: require('../../assets/nibiru/the-fool.jpg'),
  },
  {
    id: 'hype',
    name: venueName('hype'),
    genre: 'Copii',
    vibe: 'Joacă',
    nowPlaying: 'Loc de joacă de 3500 mp',
    walkMin: 7,
    x: 60,
    y: 300,
    crowd: [0.5, 0.42, 0.35, 0.28, 0.22, 0.18, 0.15],
    forecast: { 30: 0.1, 60: 0.05 },
    cover: require('../../assets/nibiru/hype-play.jpg'),
  },
];

// Food on the Promenada (30+ places; brands from 2026 press). wait = minutes in line now.
export const FOOD = [
  { id: 'kfc', name: 'KFC', kind: 'Pui', wait: 11, walkMin: 3, x: 210, y: 330, crowd: [0.6, 0.64, 0.7, 0.74, 0.78, 0.8, 0.82], cover: img('1626645738196-c2a7c87a8f58') },
  { id: 'tacobell', name: 'Taco Bell', kind: 'Mexican', wait: 6, walkMin: 3, x: 220, y: 345, crowd: [0.4, 0.44, 0.48, 0.5, 0.52, 0.55, 0.56], cover: img('1565299585323-38d6b0865b47') },
  { id: 'burgerfactory', name: 'Burger Factory', kind: 'Burgeri', wait: 14, walkMin: 4, x: 240, y: 380, crowd: [0.6, 0.66, 0.72, 0.78, 0.82, 0.86, 0.9], cover: img('1568901346375-23c9450c58cd') },
  { id: 'trevi', name: 'Trevi Pizza', kind: 'Pizza', wait: 5, walkMin: 2, x: 180, y: 360, crowd: [0.4, 0.42, 0.45, 0.46, 0.48, 0.5, 0.5], cover: img('1513104890138-7c749659a591') },
  { id: 'baneasa', name: 'Shaormeria Băneasa', kind: 'Shaorma', wait: 3, walkMin: 2, x: 170, y: 330, crowd: [0.5, 0.48, 0.44, 0.4, 0.36, 0.33, 0.3], cover: img('1529006557810-274b9b2fc783') },
  { id: 'splendid', name: 'Splendid Chicken', kind: 'Pui', wait: 4, walkMin: 5, x: 260, y: 400, crowd: [0.35, 0.36, 0.38, 0.4, 0.4, 0.42, 0.42], cover: img('1562967914-608f82629710') },
  { id: 'cartofisserie', name: 'Cartofisserie', kind: 'Cartofi', wait: 2, walkMin: 4, x: 200, y: 400, crowd: [0.3, 0.28, 0.26, 0.25, 0.24, 0.22, 0.2], cover: img('1573080496219-bb080dd4f877') },
];

// Demo previews for src/services/previews.js when Supabase isn't configured.
// Empty: the official cameras are posts now (INITIAL_POSTS).
export const LIVES = [];

// Busy spots without a page of their own (shown on the map only).
export const ZONES = [{ id: 'gate', name: 'Intrare', x: 72, y: 40, crowd: [0.7, 0.62, 0.55, 0.45, 0.4, 0.36, 0.33] }];

// Personal recommendations for ME (ML model output).
export const RECOMMENDATIONS = [
  { areaId: 'promenada', match: 0.94 },
  { areaId: 'beraria', match: 0.89 },
  { areaId: 'thefool', match: 0.77 },
  { areaId: 'planete', match: 0.72 },
  { areaId: 'parc', match: 0.66 },
];

// Concerts, from Nibiru's events page. `live` = on stage right now.
// Tickets are sold by Nibiru: we only link out.
export const EVENTS = [
  {
    id: 'irina-rimes',
    artist: 'Irina Rimes',
    areaId: 'promenada',
    when: 'Acum',
    live: true,
    poster: require('../../assets/nibiru/irina-rimes.jpg'),
    url: NIBIRU_URL,
  },
  {
    id: 'luis-gabriel',
    artist: 'Luis Gabriel',
    areaId: 'beraria',
    when: 'Azi · 23:30',
    price: 79,
    poster: require('../../assets/nibiru/luis-gabriel.jpg'),
    url: `${NIBIRU_URL}/berarie`,
  },
  {
    id: 'iuly-neamtu',
    artist: 'Iuly Neamțu',
    areaId: 'beraria',
    when: '4 iulie',
    price: 79,
    poster: require('../../assets/nibiru/iuly-neamtu.jpg'),
    url: `${NIBIRU_URL}/berarie`,
  },
  {
    id: 'leo-balkan-fire',
    artist: 'Leo de la Roșiori',
    areaId: 'arena',
    when: '19 august',
    price: 99,
    poster: require('../../assets/nibiru/leo-de-la-rosiori.jpg'),
    url: NIBIRU_URL,
  },
];

// All at Nibiru Arena (nibiru.net). Only the ones we have posters for.
export const FESTIVALS = [
  { id: 'galaxia', name: 'Galaxia Festival', dates: '15–18 iulie', from: 1, poster: require('../../assets/nibiru/galaxia.jpg'), url: `${NIBIRU_URL}/galaxia` },
  { id: 'nebula-x', name: 'Nebula X Festival', dates: '22–25 iulie', from: 199, poster: require('../../assets/nibiru/nebula-x.jpg'), url: NIBIRU_URL },
  { id: 'kpop-days', name: 'K-Pop Days', dates: '6–8 august', from: 1, poster: require('../../assets/nibiru/kpop-days.jpg'), url: NIBIRU_URL },
];

// type: photo | video | live. inFeed: false = only in the venue's story (official cameras).
export const INITIAL_POSTS = [
  {
    id: 'cam-promenada',
    user: NIBIRU,
    areaId: 'promenada',
    time: 'acum',
    type: 'live',
    viewers: 1240,
    media: img('1540039155733-5bb30b53aa14'),
    caption: 'Irina Rimes a urcat pe Center Stage.',
    likes: 2310,
  },
  {
    id: 'p1',
    user: U.andreea,
    areaId: 'promenada',
    time: 'acum 4 min',
    type: 'video',
    duration: '0:24',
    media: img('1470229722913-7c0e2dbbafd3'),
    caption: 'Nu se mai poate respira în față, dar merită 100%',
    likes: 312,
  },
  {
    id: 'p2',
    user: U.ioana,
    areaId: 'beraria',
    time: 'acum 9 min',
    type: 'photo',
    media: require('../../assets/nibiru/beraria.jpg'),
    caption: 'Ne încălzim pentru Luis Gabriel. Încă sunt mese libere în spate.',
    likes: 541,
  },
  {
    id: 'info-promenada',
    user: NIBIRU,
    areaId: 'promenada',
    time: 'acum 12 min',
    type: 'photo',
    media: require('../../assets/nibiru/promenada.jpg'),
    caption: 'Promenada e deschisă zilnic de la 17:00. Studenții intră gratuit cu înscriere pe studenti.nibiru.net.',
    likes: 1480,
  },
  {
    id: 'p3',
    user: U.radu,
    areaId: 'baneasa',
    time: 'acum 18 min',
    type: 'photo',
    media: img('1529006557810-274b9b2fc783'),
    caption: 'Shaorma de la Băneasa, coada merge repede.',
    likes: 187,
  },
  {
    id: 'p4',
    user: U.vlad,
    areaId: 'parc',
    time: 'acum 26 min',
    type: 'photo',
    media: require('../../assets/nibiru/parc-distractii.jpg'),
    caption: 'Am stat 5 minute la roată. Priveliștea de sus e altceva.',
    likes: 96,
  },
  {
    id: 'p5',
    user: U.maria,
    areaId: 'planete',
    time: 'acum 40 min',
    type: 'photo',
    media: require('../../assets/nibiru/muzeul-planetelor.jpg'),
    caption: 'Seara, când se aprind planetele.',
    likes: 822,
  },
  // Official cameras, story only
  {
    id: 'cam-beraria',
    user: NIBIRU,
    areaId: 'beraria',
    time: 'acum',
    type: 'live',
    viewers: 420,
    media: img('1459749411175-04bf5292ceea'),
    caption: 'Luis Gabriel urcă la 23:30.',
    likes: 610,
    inFeed: false,
  },
  {
    id: 'cam-arena',
    user: NIBIRU,
    areaId: 'arena',
    time: 'acum',
    type: 'live',
    viewers: 188,
    media: require('../../assets/nibiru/arena.jpg'),
    caption: '',
    likes: 240,
    inFeed: false,
  },
  {
    id: 'cam-thefool',
    user: NIBIRU,
    areaId: 'thefool',
    time: 'acum 5 min',
    type: 'photo',
    media: require('../../assets/nibiru/the-fool.jpg'),
    caption: 'Open mic la The Fool. Mai sunt locuri.',
    likes: 134,
    inFeed: false,
  },
];

const c = (id, user, text, time, likes = 0) => ({ id, user, text, time, likes });

export const INITIAL_COMMENTS = {
  'cam-promenada': [
    c('c1', U.bianca, 'Venim! Pe unde e mai liber?', '1 min', 12),
    c('c2', U.tudor, 'Pe partea stângă, lângă turnul de sunet, e ok', '1 min', 31),
  ],
  p1: [
    c('c3', U.maria, 'Unde ești? Suntem lângă bar', '3 min', 2),
    c('c4', U.cosmin, 'Sunetul e perfect anul ăsta', '2 min', 18),
    c('c5', U.andreea, '@maria.dum în dreapta scenei, la al doilea stâlp', '1 min', 1),
  ],
  p2: [
    c('c6', U.vlad, 'Câte mese mai sunt?', '6 min', 0),
    c('c7', U.ioana, '@vladi vreo 4-5 în spate', '5 min', 3),
  ],
  'info-promenada': [
    c('c8', U.bianca, 'Biletul de Promenadă include și Berăria?', '10 min', 4),
    c('c9', NIBIRU, 'Nu, Berăria, Arena și celelalte locații cu plată au bilet separat.', '8 min', 57),
  ],
  p3: [c('c10', U.tudor, 'Cât costă o porție?', '15 min', 1)],
  p4: [],
  p5: [c('c11', U.ioana, 'Ce poză!', '35 min', 6)],
};

// ---- helpers ----------------------------------------------------------------
export const areaById = (id) => AREAS.find((a) => a.id === id);
export const foodById = (id) => FOOD.find((f) => f.id === id);
// Any place a post can be tagged with: a venue or a food spot.
export const placeById = (id) => areaById(id) ?? foodById(id);
export const crowdNow = (spot) => spot.crowd[spot.crowd.length - 1];
export const crowdAt = (spot, step = spot.crowd.length - 1) => spot.crowd[step];
export const crowdLabel = (c) =>
  c > 0.85 ? 'Plin' : c > 0.65 ? 'Aglomerat' : c > 0.4 ? 'Moderat' : 'Liniștit';
export const pct = (c) => `${Math.round(c * 100)}%`;
export const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : String(n));
=======
// Mock data shaped like what Supabase + the ML service will return.
// Screens read it through src/data/hooks.js, so swapping in the real backend
// only means changing the hooks. Names of areas, artists and people are made up.
const img = (id) => `https://images.unsplash.com/photo-${id}?w=900&q=75&auto=format&fit=crop`;
const avatar = (n) => `https://i.pravatar.cc/150?img=${n}`;

export const FESTIVAL = 'Promenada Nibiru 2027';

export const ME = {
  id: 'me',
  name: 'Alexis P.',
  firstName: 'Alexis',
  handle: '@alexis',
  avatar: avatar(5),
  tastes: ['House', 'Techno'], // learned by the ML model from the user's activity
};

// A festival area = a place with its own music + vibe.
// crowd:    0–1 snapshots every 10 min, last value = now  (Supabase, from location pings)
// forecast: predicted crowd in 30 / 60 min               (ML model)
// x / y:    position on the venue map, viewBox 390 × 540 (map team)
export const AREAS = [
  {
    id: 'main',
    name: 'Main Stage',
    genre: 'Pop',
    vibe: 'Energic',
    vibeEmoji: '🔥',
    nowPlaying: 'Luna Vox · live',
    walkMin: 6,
    x: 150,
    y: 120,
    crowd: [0.55, 0.61, 0.7, 0.76, 0.83, 0.88, 0.92],
    forecast: { 30: 0.97, 60: 0.84 },
    cover: img('1470229722913-7c0e2dbbafd3'),
  },
  {
    id: 'beach',
    name: 'Beach Stage',
    genre: 'House',
    vibe: 'Dansant',
    vibeEmoji: '🌅',
    nowPlaying: 'DJ set la apus',
    walkMin: 3,
    x: 288,
    y: 235,
    crowd: [0.8, 0.77, 0.72, 0.7, 0.68, 0.66, 0.64],
    forecast: { 30: 0.72, 60: 0.81 },
    cover: img('1506157786151-b8491531f063'),
  },
  {
    id: 'promenada',
    name: 'Scena Promenadă',
    genre: 'Live',
    vibe: 'Festiv',
    vibeEmoji: '🥁',
    nowPlaying: 'Toboșarii Nibiru',
    walkMin: 2,
    x: 160,
    y: 335,
    crowd: [0.2, 0.26, 0.31, 0.38, 0.44, 0.42, 0.41],
    forecast: { 30: 0.35, 60: 0.28 },
    cover: img('1533174072545-7a4b6ad7a6c3'),
  },
  {
    id: 'planet',
    name: 'Planet Dome',
    genre: 'Techno',
    vibe: 'Underground',
    vibeEmoji: '🌀',
    nowPlaying: 'Silent Disco · canal 2',
    walkMin: 8,
    x: 112,
    y: 470,
    crowd: [0.12, 0.15, 0.18, 0.2, 0.22, 0.25, 0.27],
    forecast: { 30: 0.46, 60: 0.68 },
    cover: img('1514525253161-7a46d19cd819'),
  },
];

// Busy spots without music (shown on the map only).
export const ZONES = [
  { id: 'food', name: 'Food Court', x: 258, y: 392, crowd: [0.5, 0.55, 0.6, 0.66, 0.7, 0.72, 0.74] },
  { id: 'gate', name: 'Intrare', x: 72, y: 40, crowd: [0.7, 0.62, 0.55, 0.45, 0.4, 0.36, 0.33] },
];

// Personal recommendations for ME (ML model output).
export const RECOMMENDATIONS = [
  { areaId: 'beach', match: 0.94, reason: 'Îți place house și ești la 3 min' },
  { areaId: 'planet', match: 0.88, reason: 'Techno, încă e loc. Se umple în ~1h' },
  { areaId: 'promenada', match: 0.61, reason: 'Liniștit acum, bun de o pauză' },
];

// Short lives / previews currently running (expire after a few minutes).
export const LIVES = [
  { id: 'l1', areaId: 'main', user: 'andreea.m', thumb: img('1501386761578-eac5c94b800a'), viewers: 214 },
  { id: 'l2', areaId: 'beach', user: 'ioanap', thumb: img('1506157786151-b8491531f063'), viewers: 98 },
  { id: 'l3', areaId: 'planet', user: 'raducc', thumb: img('1514525253161-7a46d19cd819'), viewers: 41 },
  { id: 'l4', areaId: 'promenada', user: 'vladi', thumb: img('1533174072545-7a4b6ad7a6c3'), viewers: 27 },
];

export const INITIAL_POSTS = [
  {
    id: '1',
    user: { name: 'Andreea M.', handle: '@andreea.m', avatar: avatar(47) },
    areaId: 'main',
    festival: FESTIVAL,
    time: 'acum 4 min',
    type: 'video',
    duration: '0:24',
    media: img('1470229722913-7c0e2dbbafd3'),
    caption: 'Nu se mai poate respira în față, dar merită 100% 🔥',
    likes: 312,
    comments: 28,
  },
  {
    id: '2',
    user: { name: 'Ioana P.', handle: '@ioanap', avatar: avatar(32) },
    areaId: 'beach',
    festival: FESTIVAL,
    time: 'acum 9 min',
    type: 'video',
    duration: '0:15',
    media: img('1506157786151-b8491531f063'),
    caption: 'Apus + house. Încă se poate intra fără coadă.',
    likes: 541,
    comments: 46,
  },
  {
    id: '3',
    user: { name: 'Vlad Ionescu', handle: '@vladi', avatar: avatar(12) },
    areaId: 'promenada',
    festival: FESTIVAL,
    time: 'acum 11 min',
    type: 'photo',
    media: img('1533174072545-7a4b6ad7a6c3'),
    caption: 'Toboșarii ăștia au oprit toată promenada.',
    likes: 187,
    comments: 9,
  },
  {
    id: '4',
    user: { name: 'Radu C.', handle: '@raducc', avatar: avatar(59) },
    areaId: 'planet',
    festival: FESTIVAL,
    time: 'acum 26 min',
    type: 'photo',
    media: img('1514525253161-7a46d19cd819'),
    caption: 'Încă e loc la Dome. Profitați 🎧',
    likes: 96,
    comments: 5,
  },
  {
    id: '5',
    user: { name: 'Maria D.', handle: '@maria.dum', avatar: avatar(44) },
    areaId: 'main',
    festival: FESTIVAL,
    time: 'acum 40 min',
    type: 'photo',
    media: img('1501386761578-eac5c94b800a'),
    caption: 'Prima seară din sezon ✨',
    likes: 822,
    comments: 61,
  },
];

// ---- helpers ----------------------------------------------------------------
export const areaById = (id) => AREAS.find((a) => a.id === id);
export const crowdNow = (spot) => spot.crowd[spot.crowd.length - 1];
export const crowdAt = (spot, step = spot.crowd.length - 1) => spot.crowd[step];
export const crowdLabel = (c) =>
  c > 0.85 ? 'Plin' : c > 0.65 ? 'Aglomerat' : c > 0.4 ? 'Moderat' : 'Liniștit';
export const pct = (c) => `${Math.round(c * 100)}%`;
>>>>>>> Stashed changes
