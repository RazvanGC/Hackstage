// Transport (spec. 2.0 §10) — date STATICE de configurare: stații, linii, trasee
// de apropiere pe hartă, trenuri. Orarul, întârzierile și ocuparea sunt simulate
// în sim/transport.js și marcate DEMO. Denumirea exactă a stației, programul și
// traseele se confirmă la integrarea cu operatorii — nu sunt date reale.

export const BUS_STOPS = [
  { id: 'bus', poiId: 'bus', name: 'Stație NIBIRU Vest', x: -150, y: 300, node: 'busW', zoneId: 'z-gate-nw' },
  { id: 'bus-se', poiId: 'bus-se', name: 'Stație NIBIRU Sud-Est', x: 1330, y: 1316, node: 'busSE', zoneId: 'z-gate-se' },
];

// Liniile NIBIRU (fictive). headway = minute între curse; offset = prima cursă după 18:00.
// approach = polilinia pe care autobuzul apare pe hartă înainte de stație (ultimii ~400 m).
export const BUS_LINES = [
  {
    id: 'N1', name: 'N1 · Costinești Centru', color: '#FF5FB4', stopId: 'bus-se', headway: 12, offset: 4, capacity: 60,
    route: ['Stație NIBIRU Sud-Est', 'Costinești Centru', 'Costinești Sat', 'Schitu'],
    approach: [[1700, 1316], [1460, 1316], [1330, 1316]],
  },
  {
    id: 'N2', name: 'N2 · Tuzla – Constanța', color: '#ADE2FF', stopId: 'bus', headway: 20, offset: 9, capacity: 80,
    route: ['Stație NIBIRU Vest', 'Tuzla', 'Techirghiol', 'Constanța Sud'],
    approach: [[-380, 340], [-200, 340], [-150, 318]],
  },
  {
    id: 'N3', name: 'N3 · Shuttle Parcare', color: '#F5D547', stopId: 'bus', headway: 10, offset: 2, capacity: 45,
    route: ['Parcare', 'Stație NIBIRU Vest'],
    approach: [[-300, 60], [-250, 200], [-150, 300]],
  },
];

export const STATION = {
  id: 'train',
  name: 'Gara Costinești',
  note: 'Denumirea stației și programul se confirmă cu operatorul.',
  operator: 'Operator feroviar (de confirmat)',
  node: 'stationN',
};

// Trenuri DEMO: minute de la 18:00. Numerele și orele sunt fictive.
export const TRAINS = [
  { id: 'R-9701', type: 'R', dir: 'dep', to: 'Constanța', at: 52, platform: 1 },
  { id: 'R-9706', type: 'R', dir: 'arr', from: 'Mangalia', at: 74, platform: 2 },
  { id: 'IR-1683', type: 'IR', dir: 'dep', to: 'București Nord', at: 118, platform: 1 },
  { id: 'R-9703', type: 'R', dir: 'dep', to: 'Mangalia', at: 166, platform: 2 },
  { id: 'R-9708', type: 'R', dir: 'arr', from: 'Constanța', at: 205, platform: 1 },
  { id: 'R-9705', type: 'R', dir: 'dep', to: 'Constanța', at: 262, platform: 1 },
  { id: 'IR-1681', type: 'IR', dir: 'dep', to: 'București Nord', at: 334, platform: 1 },
  { id: 'R-9707', type: 'R', dir: 'dep', to: 'Constanța', at: 412, platform: 2 },
  { id: 'R-9709', type: 'R', dir: 'dep', to: 'Constanța', at: 478, platform: 1 },
];
