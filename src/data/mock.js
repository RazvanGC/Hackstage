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
