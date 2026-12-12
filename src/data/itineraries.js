// Itinerarii făcute de alți vizitatori (Acasă → „Itinerarii de la alți vizitatori”).
// MOCK pentru demo: oameni, opriri și voturi inventate, dar pe locurile reale din aplicație
// (id-urile din AREAS / FOOD, src/data/mock.js). Votul tău se adaugă peste `likes` / `dislikes`
// (src/state/itineraryVotes.js), iar ordinea și ratingul locurilor ies din src/lib/itineraries.js.
const avatar = (n) => `https://i.pravatar.cc/150?img=${n}`;

// Ratingul de pornire al fiecărui loc (1–5) și câte voturi are în spate.
export const PLACE_RATINGS = {
  promenada: { rating: 4.7, votes: 1840 },
  beraria: { rating: 4.5, votes: 960 },
  arena: { rating: 4.6, votes: 1320 },
  parc: { rating: 4.4, votes: 710 },
  planete: { rating: 4.2, votes: 380 },
  thefool: { rating: 4.6, votes: 540 },
  hype: { rating: 4.3, votes: 290 },
  kfc: { rating: 4.0, votes: 620 },
  tacobell: { rating: 4.1, votes: 410 },
  burgerfactory: { rating: 4.4, votes: 530 },
  trevi: { rating: 4.5, votes: 470 },
  baneasa: { rating: 4.6, votes: 880 },
  splendid: { rating: 4.2, votes: 350 },
  cartofisserie: { rating: 4.3, votes: 300 },
};

// stops: at = ora la care a ajuns acolo; what = ce a făcut (un rând).
export const ITINERARIES = [
  {
    id: 'seara-clasica',
    author: { name: 'Andreea M.', avatar: avatar(47) },
    title: 'Seara clasică: mănânci, cânți, dansezi',
    note: 'Am ajuns devreme și n-am stat la nicio coadă.',
    likes: 214,
    dislikes: 12,
    stops: [
      { placeId: 'baneasa', at: '20:15', what: 'Shaorma înainte să se umple' },
      { placeId: 'promenada', at: '21:30', what: 'Irina Rimes, din dreapta scenei' },
      { placeId: 'beraria', at: '23:20', what: 'Luis Gabriel și o bere rece' },
    ],
  },
  {
    id: 'adrenalina-si-rasete',
    author: { name: 'Vlad Ionescu', avatar: avatar(12) },
    title: 'Adrenalină, apoi râsete',
    note: 'Roata e goală cât cântă lumea pe Promenadă.',
    likes: 208,
    dislikes: 7,
    stops: [
      { placeId: 'parc', at: '20:00', what: 'Roata de 40 m și tiroliana' },
      { placeId: 'burgerfactory', at: '21:10', what: 'Burger, cât e coada mică' },
      { placeId: 'thefool', at: '21:30', what: 'Open mic la The Fool' },
      { placeId: 'promenada', at: '23:15', what: 'Afterparty pe Center Stage' },
    ],
  },
  {
    id: 'cu-cei-mici',
    author: { name: 'Maria D.', avatar: avatar(44) },
    title: 'Cu cei mici, fără nervi',
    note: 'Plecați înainte de 22:00 și prindeți parcarea liberă.',
    likes: 96,
    dislikes: 4,
    stops: [
      { placeId: 'hype', at: '18:30', what: 'Joacă la Hype Play' },
      { placeId: 'planete', at: '19:30', what: 'Turul planetelor, la lumină' },
      { placeId: 'trevi', at: '20:15', what: 'Pizza pentru toată lumea' },
      { placeId: 'parc', at: '21:00', what: 'Carusel și mașinuțe' },
    ],
  },
  {
    id: 'noapte-electronica',
    author: { name: 'Radu C.', avatar: avatar(59) },
    title: 'Noapte electronică la Arena',
    note: 'Mănâncă înainte: după 23:00 nu mai ieși din Arena.',
    likes: 131,
    dislikes: 21,
    stops: [
      { placeId: 'tacobell', at: '21:00', what: 'Ceva rapid pe drum' },
      { placeId: 'arena', at: '21:30', what: 'Warm-up, loc bun la mijloc' },
      { placeId: 'arena', at: '23:30', what: 'Headliner până la închidere' },
    ],
  },
  {
    id: 'tur-de-gustari',
    author: { name: 'Bianca L.', avatar: avatar(26) },
    title: 'Turul gustărilor de pe Promenadă',
    note: 'Câte puțin din fiecare, împărțit cu prietenii.',
    likes: 64,
    dislikes: 9,
    stops: [
      { placeId: 'cartofisserie', at: '20:00', what: 'Cartofi cu sos, de împărțit' },
      { placeId: 'splendid', at: '20:40', what: 'Aripioare crocante' },
      { placeId: 'trevi', at: '21:20', what: 'O felie de pizza la cuptor' },
      { placeId: 'beraria', at: '22:00', what: 'Bere la grădină, cu trupă live' },
    ],
  },
  {
    id: 'prima-oara',
    author: { name: 'Tudor S.', avatar: avatar(14) },
    title: 'Prima oară la NIBIRU: câte puțin din tot',
    note: 'Ordinea asta te duce în cerc, fără drum întors.',
    likes: 152,
    dislikes: 10,
    stops: [
      { placeId: 'planete', at: '19:00', what: 'Muzeul Planetelor la apus' },
      { placeId: 'parc', at: '19:45', what: 'Roata panoramică' },
      { placeId: 'kfc', at: '20:45', what: 'Cină pe Promenadă' },
      { placeId: 'promenada', at: '21:45', what: 'Concertul serii pe Center Stage' },
      { placeId: 'thefool', at: '23:15', what: 'Stand-up de seară' },
    ],
  },
];
