// Rețeaua pietonală (graf propriu, spec. §08 și 2.0 §9). Nodurile stau pe alei,
// muchiile nu traversează clădiri sau garduri.
// Atributele unei muchii (al treilea element, opțional):
//   sand       – alee de nisip / pământ (nu e accesibilă scaunelor rulante)
//   steps      – trepte (nu e accesibilă)
//   oneway     – se poate parcurge doar de la primul nod la al doilea
//   restricted – acces restricționat (ex. 'VIP'); rutare doar cu permisiunea respectivă
//   id         – identificator stabil, folosit de închiderile din scenariu
// Lungimea se calculează din coordonate; aglomerația, închiderile și starea
// operațională se aplică dinamic la rutare (logic/routing.js).
// Accesibilitatea reală trebuie confirmată cu organizatorii; aici e demonstrativă.

export const NODES = {
  gateNW: [88, 300],
  nw1: [160, 350],
  west1: [130, 420],
  ber: [225, 525],
  west2: [200, 590],
  circleW: [313, 615],
  funS: [420, 432],
  promW: [300, 455],
  prom1: [420, 455],
  prom2: [560, 455],
  prom3: [700, 455],
  prom4: [860, 455],
  prom5: [1000, 455],
  prom6: [1110, 480],
  bFront: [1150, 530],
  east1: [1176, 590],
  lidl: [1262, 562],
  east2: [1182, 720],
  east3: [1186, 860],
  east4: [1190, 1000],
  east5: [1194, 1130],
  gateSE: [1292, 1186],
  beachA: [1300, 722],
  beachA2: [1430, 732],
  beachB: [1310, 982],
  beachB2: [1440, 992],
  mid1: [470, 628],
  jTop: [680, 540],
  circleJ: [650, 655],
  jMid: [640, 780],
  jBot: [630, 905],
  arenaN: [768, 910],
  arenaC: [768, 1035],
  arenaW: [640, 990],
  arenaE: [905, 910],
  foodW: [700, 620],
  foodE: [950, 620],
  lawnTop: [818, 700],
  lawnMid: [818, 804],
  piateta: [975, 750],
  arcN: [1030, 560],
  foolF: [990, 908],
  hypeN: [1040, 908],
  hypeC: [1030, 1110],
  south1: [940, 1205],
  south2: [1110, 1205],
  park1: [352, 852],
  park2: [302, 730],
  park3: [470, 940],
  park4: [600, 986],
  park5: [520, 728],
  park6: [210, 1050],
  parkSW: [120, 1225],
  // Zonele de destinație din fața scenelor (spec. 2.0 §11)
  arenaBack: [768, 962],
  arenaFront: [768, 1094],
  arenaLeft: [688, 1052],
  arenaRight: [842, 1046],
  arenaVip: [880, 1040],
  cFront: [1182, 500],
  cBack: [1098, 566],
  cSide: [1222, 560],
  // Transport și exterior
  busSE: [1330, 1316],
  exitW: [-20, 336],
  busW: [-150, 300],
  railW: [-52, 820],
  stationN: [-110, 1238],
};

// Noduri ușor de recunoscut, preferate ca puncte de întâlnire (Smart Meet).
export const LANDMARKS = {
  piateta: 'Piațeta NIBIRU',
  circleW: 'Rondul de Vest',
  park1: 'Rondul Planetelor',
  circleJ: 'Rondul Tirolianei',
  lawnTop: 'Vârful peluzelor centrale',
  arenaN: 'Intrarea în Arena',
  prom3: 'Promenada — centru',
  prom1: 'Promenada — vest',
  prom5: 'Promenada — est',
  foodW: 'Food Corner',
  ber: 'Berăria NIBIRU',
  east2: 'Promenada Est',
  east4: 'Fashion Street',
  bFront: 'Central Stage',
  hypeN: 'Hype Play',
  gateNW: 'Acces Rapid Nord-Vest',
  gateSE: 'Acces Rapid Sud-Est',
};

// [a, b, flags?]
export const EDGES = [
  ['gateNW', 'nw1'], ['nw1', 'west1'], ['nw1', 'promW'], ['west1', 'ber'], ['ber', 'west2'],
  ['west2', 'circleW'], ['ber', 'promW'], ['promW', 'prom1'], ['prom1', 'funS'], ['prom1', 'prom2'],
  ['prom2', 'prom3'], ['prom3', 'prom4'], ['prom4', 'prom5'], ['prom5', 'prom6'], ['prom6', 'bFront'],
  ['bFront', 'east1'], ['east1', 'lidl'], ['east1', 'east2'], ['east2', 'east3'], ['east3', 'east4'],
  ['east4', 'east5'], ['east5', 'gateSE'],
  ['east2', 'beachA'], ['beachA', 'beachA2', { sand: true }], ['east4', 'beachB'], ['beachB', 'beachB2', { sand: true }],
  ['circleW', 'mid1'], ['mid1', 'circleJ'], ['prom2', 'mid1'], ['prom3', 'jTop'], ['jTop', 'circleJ'],
  ['circleJ', 'jMid'], ['jMid', 'jBot', { id: 'alley-j-south' }], ['jBot', 'arenaN'], ['arenaN', 'arenaC'], ['arenaN', 'arenaE'],
  ['jBot', 'arenaW'], ['arenaW', 'arenaC'],
  ['jTop', 'foodW'], ['foodW', 'foodE'], ['foodE', 'arcN'], ['arcN', 'prom5'], ['arcN', 'east1'],
  ['circleJ', 'foodW'], ['foodW', 'lawnTop'], ['foodE', 'lawnTop'], ['lawnTop', 'lawnMid'],
  ['lawnMid', 'jMid'], ['lawnMid', 'arenaN'], ['lawnMid', 'arenaE'],
  ['foodE', 'piateta'], ['piateta', 'east2'], ['piateta', 'foolF'], ['arenaE', 'foolF'], ['foolF', 'hypeN'],
  ['hypeN', 'east4'], ['hypeN', 'hypeC'], ['hypeC', 'south2'], ['arenaC', 'south1'], ['south1', 'south2'],
  ['south2', 'east5'],
  ['circleW', 'park2'], ['park2', 'park1'], ['park1', 'park3'], ['park3', 'park4'], ['park4', 'arenaW'],
  ['park1', 'park5'], ['park5', 'circleJ'], ['park1', 'park6', { sand: true }], ['park6', 'parkSW', { sand: true }],
  // Arena: din spate spre față, laterale, VIP (restricționat)
  ['arenaN', 'arenaBack', { id: 'arena-entry' }], ['arenaBack', 'arenaC'], ['arenaC', 'arenaFront'],
  ['arenaC', 'arenaLeft'], ['arenaC', 'arenaRight'], ['arenaW', 'arenaLeft'], ['arenaLeft', 'arenaFront'],
  ['arenaRight', 'arenaFront'], ['arenaRight', 'arenaVip', { restricted: 'VIP' }],
  // Central Stage
  ['bFront', 'cFront'], ['bFront', 'cBack'], ['bFront', 'cSide'], ['cBack', 'arcN'], ['cSide', 'east1'],
  // Transport: stația SE, ieșirea vest, stația de autobuz vest, gara
  ['gateSE', 'busSE'], ['gateNW', 'exitW'], ['exitW', 'busW'], ['exitW', 'railW'], ['railW', 'stationN'],
];
