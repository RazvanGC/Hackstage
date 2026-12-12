// Mock data shaped like what Supabase + the ML service will return.
// Screens read it through src/data/hooks.js, so swapping in the real backend
// only means changing the hooks.
//
// Real (nibiru.net, Nibiru's app, press from 2026): venues and their photos,
// restaurant brands, concerts, festivals, ticket links, Promenada access rules.
// Images in assets/nibiru are cropped from app screenshots — swap in originals.
// Made up: people, posts, comments, crowd numbers, queue times, map x/y.
// The draft pretends it's 1 iulie 2027, ~22:15.
import { CONCERTS, NIBIRU_URL } from './concerts';
import { FESTIVAL, venueName } from './venues';

export { FESTIVAL };

const img = (id) => `https://images.unsplash.com/photo-${id}?w=900&q=75&auto=format&fit=crop`;
const avatar = (n) => `https://i.pravatar.cc/150?img=${n}`;

export { NIBIRU_URL };

export const ME = {
  id: 'me',
  name: 'Alexis P.',
  firstName: 'Alexis',
  handle: '@alexis',
  avatar: avatar(5),
  birthYear: null, // unknown: asked once at check-in (src/journey/useBirthYear.js). Later: Supabase profile.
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
  alex: { id: 'alex', name: 'Alex M.', handle: '@alex.m', avatar: avatar(68) },
  dana: { id: 'dana', name: 'Dana V.', handle: '@dana.v', avatar: avatar(5) },
  mihai: { id: 'mihai', name: 'Mihai T.', handle: '@mihait', avatar: avatar(33) },
  elena: { id: 'elena', name: 'Elena B.', handle: '@elenab', avatar: avatar(9) },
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

// Smaller bars, cafés and shops for the Home feed („Ce se întâmplă acum”): the places where a
// crowd gathers without a stage. The big stages and attractions stay in the stories row.
// ids = the POI ids of the official map (src/features/map/data/pois.js), so „Vreau să merg”
// routes straight to them. MOCK crowd; capacity = how many people fill the place.
const spot = (id, name, kind, capacity, crowd, soon) => ({ id, name, kind, capacity, crowd, forecast: { 30: soon, 60: soon } });
export const SPOTS = [
  spot('bar-promenada', 'Cocktail bar + Kiss FM', 'Bar', 180, [0.42, 0.5, 0.58, 0.66, 0.72, 0.78, 0.84], 0.92),
  spot('altos', 'Altos Bar', 'Bar', 120, [0.3, 0.36, 0.44, 0.52, 0.6, 0.66, 0.71], 0.8),
  spot('bar-est', 'Ursus Sports Bar', 'Bar', 160, [0.5, 0.52, 0.55, 0.6, 0.63, 0.66, 0.68], 0.72),
  spot('bar-arena-w', 'House of Glo', 'Bar', 140, [0.2, 0.26, 0.33, 0.4, 0.48, 0.55, 0.62], 0.74),
  spot('piateta', 'Love Beach · DJ Corner', 'DJ', 400, [0.25, 0.3, 0.38, 0.47, 0.55, 0.61, 0.66], 0.78),
  spot('pick-up', 'Pick Up Coffee', 'Cafenea', 50, [0.6, 0.58, 0.55, 0.52, 0.5, 0.47, 0.45], 0.4),
  spot('book-zone', 'Book Zone + Cafenea', 'Cafenea', 60, [0.3, 0.32, 0.35, 0.36, 0.38, 0.4, 0.41], 0.38),
  spot('pokka', 'Pokka Churros', 'Desert', 40, [0.4, 0.46, 0.52, 0.58, 0.63, 0.7, 0.76], 0.8),
  spot('fs-party', 'Party Shop', 'Magazin', 45, [0.2, 0.28, 0.36, 0.45, 0.52, 0.58, 0.64], 0.6),
  spot('fs-urban', 'Secret Fashion Society', 'Magazin', 60, [0.35, 0.36, 0.38, 0.4, 0.42, 0.43, 0.44], 0.4),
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
const posters = {
  'irina-rimes': require('../../assets/nibiru/irina-rimes.jpg'),
  'luis-gabriel': require('../../assets/nibiru/luis-gabriel.jpg'),
  'iuly-neamtu': require('../../assets/nibiru/iuly-neamtu.jpg'),
  'leo-balkan-fire': require('../../assets/nibiru/leo-de-la-rosiori.jpg'),
};
// Fără afiș propriu: afișul festivalului, altfel imaginea locului.
const festivalPosters = {
  galaxia: require('../../assets/nibiru/galaxia.jpg'),
  'nebula-x': require('../../assets/nibiru/nebula-x.jpg'),
  'kpop-days': require('../../assets/nibiru/kpop-days.jpg'),
};
const venuePosters = {
  promenada: require('../../assets/nibiru/promenada.jpg'),
  beraria: require('../../assets/nibiru/beraria.jpg'),
  arena: require('../../assets/nibiru/arena.jpg'),
};
export const EVENTS = CONCERTS.map((event) => ({
  ...event,
  poster: posters[event.id] ?? festivalPosters[event.festival] ?? venuePosters[event.areaId],
}));

// All at Nibiru Arena (nibiru.net). Only the ones we have posters for.
export const FESTIVALS = [
  { id: 'galaxia', name: 'Galaxia Festival', dates: '15–18 iulie', from: 499, poster: require('../../assets/nibiru/galaxia.jpg'), url: `${NIBIRU_URL}/galaxia` },
  { id: 'nebula-x', name: 'Nebula X Festival', dates: '22–25 iulie', from: 199, poster: require('../../assets/nibiru/nebula-x.jpg'), url: NIBIRU_URL },
  { id: 'kpop-days', name: 'K-Pop Days', dates: '6–8 august', from: 249, poster: require('../../assets/nibiru/kpop-days.jpg'), url: NIBIRU_URL },
];

// More photos from the community, so that every place has an album on Home (the feed is
// grouped by place, see src/lib/feed.js). MOCK: people, captions and numbers are made up.
const photo = (id, user, areaId, time, media, caption, likes, going) => ({
  id, user, areaId, time, type: 'photo', media, caption, likes, going,
});
const COMMUNITY_POSTS = [
  // Promenada (Center Stage)
  photo('f1', U.bianca, 'promenada', 'acum 2 min', img('1492684223066-81342ee5ff30'), 'Confetti la refren. Tot Center Stage cântă.', 428, 61),
  photo('f2', U.cosmin, 'promenada', 'acum 7 min', img('1429962714451-bb934ecdc4ec'), 'Inimi pentru Irina.', 276, 34),
  // Berăria
  photo('f3', U.tudor, 'beraria', 'acum 3 min', img('1436076863939-06870fe779c2'), 'Prima bere, înainte de Luis Gabriel.', 389, 58),
  photo('f4', U.alex, 'beraria', 'acum 15 min', img('1541532713592-79a0317b6b77'), 'Masa noastră e cea mai gălăgioasă.', 204, 27),
  photo('f5', U.dana, 'beraria', 'acum 31 min', img('1470337458703-46ad1756a187'), 'La barul din spate nu e coadă.', 118, 12),
  // Arena
  photo('f6', U.radu, 'arena', 'acum 5 min', img('1514525253161-7a46d19cd819'), 'Warm-up-ul a început tare. Luminile sunt altceva.', 512, 84),
  photo('f7', U.mihai, 'arena', 'acum 11 min', img('1470225620780-dba8ba36b745'), 'De lângă pupitru se vede tot.', 344, 41),
  photo('f8', U.andreea, 'arena', 'acum 22 min', img('1506157786151-b8491531f063'), 'Încă e loc la mijloc.', 167, 19),
  // Parcul de distracții
  photo('f9', U.elena, 'parc', 'acum 6 min', img('1502136969935-8d8eef54d77b'), 'Lanțurile, luminate. Coadă de 5 minute.', 233, 37),
  photo('f10', U.bianca, 'parc', 'acum 34 min', img('1513889961551-628c1e5e2ee9'), 'De după-amiază, când era încă lumină.', 88, 6),
  // Muzeul Planetelor
  photo('f11', U.cosmin, 'planete', 'acum 14 min', img('1462331940025-496dfbfc7564'), 'Proiecția din cupolă.', 301, 22),
  photo('f12', U.dana, 'planete', 'acum 48 min', img('1446776811953-b23d57bd21aa'), 'Pământul, văzut de la intrare.', 142, 9),
  // The Fool
  photo('f13', U.vlad, 'thefool', 'acum 8 min', img('1527224857830-43a7acc85260'), 'Open mic. Al treilea comediant a rupt sala.', 265, 33),
  photo('f14', U.maria, 'thefool', 'acum 27 min', img('1485872299829-c673f5194813'), 'Două pahare și multe râsete.', 97, 11),
  // Hype Play
  photo('f25', U.maria, 'hype', 'acum 19 min', require('../../assets/nibiru/hype-play.jpg'), 'Cei mici nu mai vor să plece.', 109, 13),
  // Mâncare
  photo('f15', U.mihai, 'kfc', 'acum 10 min', img('1626645738196-c2a7c87a8f58'), 'Coada e lungă, dar merge.', 74, 9),
  photo('f16', U.alex, 'tacobell', 'acum 13 min', img('1565299585323-38d6b0865b47'), 'Tacos între două concerte.', 121, 16),
  photo('f17', U.tudor, 'burgerfactory', 'acum 6 min', img('1551782450-a2132b4ba21d'), 'Burgerul serii.', 356, 44),
  photo('f18', U.elena, 'burgerfactory', 'acum 21 min', img('1550547660-d9450f859349'), 'Doi, că nu ne-am putut hotărî.', 189, 18),
  photo('f19', U.ioana, 'trevi', 'acum 9 min', img('1565299624946-b28f40a0ae38'), 'Pizza scoasă acum din cuptor.', 298, 39),
  photo('f20', U.radu, 'trevi', 'acum 38 min', img('1513104890138-7c749659a591'), 'O felie din mers.', 84, 7),
  photo('f21', U.dana, 'baneasa', 'acum 4 min', img('1555939594-58d7cb561ad1'), 'Platoul mixt, pentru patru.', 243, 35),
  photo('f22', U.cosmin, 'splendid', 'acum 16 min', img('1562967914-608f82629710'), 'Aripioare crocante, fără coadă.', 132, 15),
  photo('f23', U.andreea, 'cartofisserie', 'acum 5 min', img('1576107232684-1279f390859f'), 'Cartofi cu de toate. Coadă: 2 minute.', 211, 29),
  photo('f24', U.mihai, 'cartofisserie', 'acum 29 min', img('1585109649139-366815a0d713'), 'Porția mică. Da, asta e cea mică.', 156, 12),
  // Baruri mici, cafenele și magazine (SPOTS)
  photo('s1', U.alex, 'bar-promenada', 'acum 1 min', img('1566417713940-fe7c737a9ef2'), 'Barmanul face show. Se strânge lumea la tejghea.', 468, 92),
  photo('s2', U.ioana, 'bar-promenada', 'acum 6 min', img('1544145945-f90425340c7e'), 'Trei din meniul nou. Cel roșu câștigă.', 342, 57),
  photo('s3', U.dana, 'bar-promenada', 'acum 17 min', img('1514362545857-3bc16c4c7d1b'), 'Old fashioned cu rozmarin.', 189, 21),
  photo('s4', U.vlad, 'bar-promenada', 'acum 33 min', img('1525268323446-0505b6fe7778'), 'Raftul de sus.', 97, 8),
  photo('s5', U.mihai, 'altos', 'acum 3 min', img('1551538827-9c037cb4f32a'), 'Mojito făcut sub ochii tăi.', 276, 48),
  photo('s6', U.bianca, 'altos', 'acum 12 min', img('1536935338788-846bb9981813'), 'Cel cu fructe de pădure. Luați două.', 231, 33),
  photo('s7', U.cosmin, 'altos', 'acum 25 min', img('1516997121675-4c2d1684aa3e'), 'Încă sunt mese la geam.', 104, 12),
  photo('s8', U.tudor, 'bar-est', 'acum 2 min', img('1575037614876-c38a4d44f5b8'), 'Gol în prelungiri. A sărit tot barul.', 397, 66),
  photo('s9', U.radu, 'bar-est', 'acum 9 min', img('1543007630-9710e4a00a20'), 'Meciul e pe toate ecranele.', 214, 29),
  photo('s10', U.elena, 'bar-est', 'acum 28 min', img('1528605248644-14dd04022da1'), 'Terasa, la o bere.', 121, 14),
  photo('s11', U.andreea, 'bar-arena-w', 'acum 4 min', img('1572116469696-31de0f17cc34'), 'Luminile de la House of Glo.', 318, 51),
  photo('s12', U.maria, 'bar-arena-w', 'acum 14 min', img('1510812431401-41d2bd2722f3'), 'Noroc, înainte de Arena.', 176, 24),
  photo('s13', U.alex, 'bar-arena-w', 'acum 30 min', img('1527529482837-4698179dc6ce'), 'Masa lungă din spate e a noastră.', 92, 9),
  photo('s14', U.radu, 'piateta', 'acum 2 min', img('1501281668745-f7f57925c3b4'), 'DJ Corner s-a umplut în zece minute.', 421, 88),
  photo('s15', U.bianca, 'piateta', 'acum 8 min', img('1516450360452-9312f5e86fc7'), 'Dansăm pe nisip.', 287, 46),
  photo('s16', U.mihai, 'piateta', 'acum 20 min', img('1499364615650-ec38552f4f34'), 'Setul de la 22:00.', 143, 17),
  photo('s17', U.dana, 'pick-up', 'acum 5 min', img('1495474472287-4d71bcdd2085'), 'Pauză de cafea între concerte.', 208, 26),
  photo('s18', U.elena, 'pick-up', 'acum 16 min', img('1509042239860-f550ce710b93'), 'Flat white, fără coadă.', 134, 13),
  photo('s19', U.cosmin, 'pick-up', 'acum 41 min', img('1501339847302-ac426a4a7cbb'), 'Deschis până la 02:00.', 71, 5),
  photo('s20', U.ioana, 'book-zone', 'acum 11 min', img('1481627834876-b7833e8f5570'), 'Cel mai liniștit loc din tot NIBIRU.', 192, 18),
  photo('s21', U.tudor, 'book-zone', 'acum 24 min', img('1445116572660-236099ec97a0'), 'Ceai și o carte, la masa de la geam.', 118, 10),
  photo('s22', U.maria, 'book-zone', 'acum 52 min', img('1507842217343-583bb7270b66'), 'Am plecat cu trei cărți.', 64, 4),
  photo('s23', U.andreea, 'pokka', 'acum 3 min', img('1551024506-0bccd828d307'), 'Churros cu caramel sărat, făcute pe loc.', 356, 62),
  photo('s24', U.vlad, 'pokka', 'acum 19 min', img('1558961363-fa8fdf82db35'), 'Și fursecuri calde.', 127, 15),
  photo('s25', U.bianca, 'fs-party', 'acum 7 min', img('1530103862676-de8c9debad1d'), 'Baloane pentru ziua Mariei. Le-au umflat pe loc.', 163, 22),
  photo('s26', U.alex, 'fs-party', 'acum 26 min', img('1513151233558-d860c5398176'), 'Tun de confetti: 25 de lei.', 89, 11),
  photo('s27', U.elena, 'fs-urban', 'acum 10 min', img('1441986300917-64674bd600d8'), 'Colecția de vară, la reducere în seara asta.', 147, 19),
  photo('s28', U.dana, 'fs-urban', 'acum 23 min', img('1483985988355-763728e1935b'), 'N-am venit pentru cumpărături. Și totuși.', 203, 16),
  photo('s29', U.ioana, 'fs-urban', 'acum 45 min', img('1470309864661-68328b2cd0a5'), 'Raftul cu jachete.', 58, 3),
  // Mâncare: încă o rundă
  photo('s30', U.vlad, 'burgerfactory', 'acum 2 min', img('1553979459-d2229ba7433b'), 'Triplu. Nu întrebați.', 284, 41),
  photo('s31', U.maria, 'trevi', 'acum 4 min', img('1563245372-f21724e3856d'), 'Bao la abur, din tura de acum.', 226, 31),
  photo('s32', U.tudor, 'baneasa', 'acum 12 min', img('1599487488170-d11ec9c172f0'), 'Frigărui pe grătar, cât stai la coadă.', 168, 20),
  photo('s33', U.andreea, 'tacobell', 'acum 27 min', img('1604382354936-07c5d9983bd3'), 'Am luat și pizza de alături.', 76, 6),
];

// type: photo | video | live. inFeed: false = only in the venue's story (official cameras).
// going: how many people tapped „Vreau să merg” from that post.
const FIRST_POSTS = [
  {
    id: 'cam-promenada',
    going: 190,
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
    going: 48,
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
    going: 73,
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
    going: 22,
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
    going: 26,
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
    going: 14,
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
    going: 31,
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
    going: 64,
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
    going: 52,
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
    going: 18,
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

export const INITIAL_POSTS = [...FIRST_POSTS, ...COMMUNITY_POSTS];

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
// Venues / food with live crowd from Supabase replace the static lists here once
// loaded (src/state/AppState.js calls setLivePlaces), so every screen that looks
// a place up by id gets the live numbers without changing.
let live = { areas: null, food: null };
export function setLivePlaces({ areas, food }) {
  live = { areas: areas ?? live.areas, food: food ?? live.food };
}
export const areaById = (id) => (live.areas ?? AREAS).find((a) => a.id === id);
export const foodById = (id) => (live.food ?? FOOD).find((f) => f.id === id);
export const spotById = (id) => SPOTS.find((spot) => spot.id === id);
// Any place a post can be tagged with: a venue, a food spot or a small bar / shop.
export const placeById = (id) => areaById(id) ?? foodById(id) ?? spotById(id);
export const crowdNow = (spot) => spot.crowd?.[spot.crowd.length - 1] ?? null;
export const crowdAt = (spot, step = spot.crowd.length - 1) => spot.crowd[step];
export const crowdLabel = (c) =>
  !Number.isFinite(c) ? 'Aglomerație indisponibilă' : c > 0.85 ? 'Plin' : c > 0.65 ? 'Aglomerat' : c > 0.4 ? 'Moderat' : 'Liniștit';
export const pct = (c) => Number.isFinite(c) ? `${Math.round(c * 100)}%` : '—';
export const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : String(n));
