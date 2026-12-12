// Placeholder data for the first draft. Stage names are illustrative.
const img = (id) => `https://images.unsplash.com/photo-${id}?w=900&q=75&auto=format&fit=crop`;
const avatar = (n) => `https://i.pravatar.cc/150?img=${n}`;

export const FESTIVAL = 'Promenada Nibiru 2027';

// crowd: 0–1, used for the small "heat" indicator on each stage.
export const STAGES = [
  { id: 'main', name: 'Main Stage', crowd: 0.92, live: 'Concert live' },
  { id: 'beach', name: 'Beach Stage', crowd: 0.64, live: 'DJ Set la apus' },
  { id: 'promenada', name: 'Scena Promenadă', crowd: 0.41, live: 'Toboșari Nibiru' },
  { id: 'planet', name: 'Planet Dome', crowd: 0.27, live: 'Silent Disco' },
];

export const POSTS = [
  {
    id: '1',
    user: { name: 'Andreea M.', handle: '@andreea.m', avatar: avatar(47) },
    stageId: 'main',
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
    user: { name: 'Vlad Ionescu', handle: '@vladi', avatar: avatar(12) },
    stageId: 'promenada',
    festival: FESTIVAL,
    time: 'acum 11 min',
    type: 'photo',
    media: img('1533174072545-7a4b6ad7a6c3'),
    caption: 'Toboșarii ăștia au oprit toată promenada.',
    likes: 187,
    comments: 9,
  },
  {
    id: '3',
    user: { name: 'Ioana P.', handle: '@ioanap', avatar: avatar(32) },
    stageId: 'beach',
    festival: FESTIVAL,
    time: 'acum 18 min',
    type: 'video',
    duration: '0:41',
    media: img('1506157786151-b8491531f063'),
    caption: 'Apus + DJ set. Atât.',
    likes: 541,
    comments: 46,
  },
  {
    id: '4',
    user: { name: 'Radu C.', handle: '@raducc', avatar: avatar(59) },
    stageId: 'planet',
    festival: FESTIVAL,
    time: 'acum 26 min',
    type: 'photo',
    media: img('1514525253161-7a46d19cd819'),
    caption: 'Liniște totală afară, nebunie în căști 🎧',
    likes: 96,
    comments: 5,
  },
  {
    id: '5',
    user: { name: 'Maria D.', handle: '@maria.dum', avatar: avatar(44) },
    stageId: 'main',
    festival: FESTIVAL,
    time: 'acum 40 min',
    type: 'photo',
    media: img('1501386761578-eac5c94b800a'),
    caption: 'Prima seară din sezon ✨',
    likes: 822,
    comments: 61,
  },
];

export const stageById = (id) => STAGES.find((s) => s.id === id);
