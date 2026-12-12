// Mock data shaped like what Supabase + the ML service will return.
// Screens read it through src/data/hooks.js, so swapping in the real backend
// only means changing the hooks.
//
// Real (from Nibiru's app / posters): venues, concerts, festivals, ticket links,
// the Muzeul Planetelor photo and the posters in assets/nibiru (cropped from
// screenshots — swap in the originals). Made up: people, posts, comments,
// restaurants, crowd numbers. The draft pretends it's 1 iulie 2027, ~22:15.
const img = (id) => `https://images.unsplash.com/photo-${id}?w=900&q=75&auto=format&fit=crop`;
const avatar = (n) => `https://i.pravatar.cc/150?img=${n}`;

export const NIBIRU_URL = 'https://nibiru.net';
export const FESTIVAL = 'Nibiru 2027';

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

// A venue = a place with its own music / activity.
// crowd:    0–1 snapshots every 10 min, last value = now  (Supabase, from location pings)
// forecast: predicted crowd in 30 / 60 min               (ML model)
// x / y:    position on the venue map, viewBox 390 × 540 (map team)
export const AREAS = [
  {
    id: 'center',
    name: 'Center Stage',
    genre: 'Pop',
    vibe: 'Concert',
    nowPlaying: 'Irina Rimes',
    walkMin: 4,
    x: 160,
    y: 300,
    crowd: [0.42, 0.5, 0.58, 0.66, 0.74, 0.8, 0.86],
    forecast: { 30: 0.93, 60: 0.78 },
    cover: img('1540039155733-5bb30b53aa14'),
  },
  {
    id: 'beraria',
    name: 'Berăria Nibiru',
    genre: 'Petrecere',
    vibe: 'Live',
    nowPlaying: 'Warm-up până la Luis Gabriel',
    walkMin: 3,
    x: 280,
    y: 220,
    crowd: [0.35, 0.38, 0.44, 0.5, 0.55, 0.6, 0.63],
    forecast: { 30: 0.74, 60: 0.92 },
    cover: img('1459749411175-04bf5292ceea'),
  },
  {
    id: 'arena',
    name: 'Nibiru Arena',
    genre: 'Electronic',
    vibe: 'Dansant',
    nowPlaying: 'DJ set',
    walkMin: 9,
    x: 120,
    y: 120,
    crowd: [0.3, 0.32, 0.31, 0.34, 0.36, 0.38, 0.4],
    forecast: { 30: 0.45, 60: 0.56 },
    cover: img('1514525253161-7a46d19cd819'),
  },
  {
    id: 'planete',
    name: 'Muzeul Planetelor',
    genre: 'Atracție',
    vibe: 'Chill',
    nowPlaying: 'Deschis până la 02:00',
    walkMin: 6,
    x: 90,
    y: 440,
    crowd: [0.6, 0.55, 0.5, 0.44, 0.38, 0.33, 0.29],
    forecast: { 30: 0.24, 60: 0.2 },
    cover: require('../../assets/nibiru/muzeul-planetelor.jpg'),
  },
];

// Places to eat / drink. wait = minutes in line right now (from crowd at the counter).
// Names are placeholders until we get Nibiru's real list.
export const FOOD = [
  {
    id: 'gratar',
    name: 'Grătar & Mici',
    kind: 'Grătar',
    wait: 3,
    walkMin: 2,
    open: '02:00',
    x: 250,
    y: 380,
    crowd: [0.5, 0.48, 0.44, 0.4, 0.36, 0.33, 0.3],
    cover: img('1555939594-58d7cb561ad1'),
  },
  {
    id: 'pizza',
    name: 'Pizza Napoletana',
    kind: 'Pizza',
    wait: 6,
    walkMin: 4,
    open: '03:00',
    x: 300,
    y: 330,
    crowd: [0.4, 0.44, 0.5, 0.52, 0.55, 0.58, 0.6],
    cover: img('1513104890138-7c749659a591'),
  },
  {
    id: 'burger',
    name: 'Burger Bar',
    kind: 'Burgeri',
    wait: 14,
    walkMin: 5,
    open: '03:00',
    x: 210,
    y: 420,
    crowd: [0.6, 0.66, 0.72, 0.78, 0.82, 0.86, 0.9],
    cover: img('1568901346375-23c9450c58cd'),
  },
  {
    id: 'beachbar',
    name: 'Beach Bar',
    kind: 'Cocktailuri',
    wait: 2,
    walkMin: 7,
    open: '04:00',
    x: 350,
    y: 470,
    crowd: [0.3, 0.28, 0.26, 0.25, 0.24, 0.22, 0.2],
    cover: img('1559339352-11d035aa65de'),
  },
];

// Busy spots without music (shown on the map only).
export const ZONES = [{ id: 'gate', name: 'Intrare', x: 72, y: 40, crowd: [0.7, 0.62, 0.55, 0.45, 0.4, 0.36, 0.33] }];

// Personal recommendations for ME (ML model output).
export const RECOMMENDATIONS = [
  { areaId: 'center', match: 0.94 },
  { areaId: 'beraria', match: 0.89 },
  { areaId: 'planete', match: 0.72 },
  { areaId: 'arena', match: 0.58 },
];

// Concerts, from Nibiru's events page. `live` = on stage right now.
// Tickets are sold by Nibiru: we only link out.
export const EVENTS = [
  {
    id: 'irina-rimes',
    artist: 'Irina Rimes',
    areaId: 'center',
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

export const FESTIVALS = [
  {
    id: 'galaxia',
    name: 'Galaxia Festival',
    dates: '15–18 iulie',
    from: 1,
    poster: require('../../assets/nibiru/galaxia.jpg'),
    url: `${NIBIRU_URL}/galaxia`,
  },
  {
    id: 'nebula-x',
    name: 'Nebula X Festival',
    dates: '22–25 iulie',
    from: 199,
    poster: require('../../assets/nibiru/nebula-x.jpg'),
    url: NIBIRU_URL,
  },
  {
    id: 'kpop-days',
    name: 'K-Pop Days',
    dates: '6–8 august',
    from: 1,
    poster: require('../../assets/nibiru/kpop-days.jpg'),
    url: NIBIRU_URL,
  },
];

// type: photo | video | live. inFeed: false = only in the venue's story (official cameras).
export const INITIAL_POSTS = [
  {
    id: 'cam-center',
    user: NIBIRU,
    areaId: 'center',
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
    areaId: 'center',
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
    media: img('1532635241-17e820acc59f'),
    caption: 'Ne încălzim pentru Luis Gabriel. Încă sunt mese libere în spate.',
    likes: 541,
  },
  {
    id: 'cam-planete',
    user: NIBIRU,
    areaId: 'planete',
    time: 'acum 12 min',
    type: 'photo',
    media: require('../../assets/nibiru/muzeul-planetelor.jpg'),
    caption: 'Muzeul Planetelor e deschis până la 02:00. Acum se intră aproape fără coadă.',
    likes: 1480,
  },
  {
    id: 'p3',
    user: U.radu,
    areaId: 'gratar',
    time: 'acum 18 min',
    type: 'photo',
    media: img('1555939594-58d7cb561ad1'),
    caption: 'Mici la grătar, coada merge repede.',
    likes: 187,
  },
  {
    id: 'p4',
    user: U.vlad,
    areaId: 'arena',
    time: 'acum 26 min',
    type: 'photo',
    media: img('1514525253161-7a46d19cd819'),
    caption: 'Arena arată ireal în seara asta. Încă e loc.',
    likes: 96,
  },
  {
    id: 'p5',
    user: U.maria,
    areaId: 'center',
    time: 'acum 40 min',
    type: 'photo',
    media: img('1501386761578-eac5c94b800a'),
    caption: 'Prima seară din iulie.',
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
    media: img('1492684223066-81342ee5ff30'),
    caption: '',
    likes: 240,
    inFeed: false,
  },
];

const c = (id, user, text, time, likes = 0) => ({ id, user, text, time, likes });

export const INITIAL_COMMENTS = {
  'cam-center': [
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
  'cam-planete': [
    c('c8', U.bianca, 'Merită cu copiii?', '10 min', 4),
    c('c9', NIBIRU, 'Da, traseul durează cam 20 de minute și e potrivit pentru copii.', '8 min', 57),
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
