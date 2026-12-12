// Prietenii care au consimțit la partajarea locației (spec. §08).
// În prototip pozițiile sunt SIMULATE: fiecare prieten urmează un itinerariu
// de noduri din graful pietonal (sim/friends.js calculează poziția la ora t).
//   itinerary: [minut de la 18:00, nod] — stă în nod, apoi merge spre următorul
//              astfel încât să ajungă exact la ora următoare.
//   sharing:   false = partajare oprită de prieten (nu i se afișează poziția)

// Poziția TA, simulată (în producție: GPS, cu acord). Itinerariul urmează scenariul
// din spec. 2.0 §12: 21:35 ești în spatele Arenei, 21:41 ajungi la petrecerea latino
// de la Bar Promenadă, apoi pleci spre fața scenei pentru artistul favorit de la 23:00.
export const ME = {
  id: 'me',
  name: 'Tu',
  node: 'prom3',
  itinerary: [[0, 'gateNW'], [40, 'ber'], [95, 'prom3'], [170, 'arenaBack'], [214, 'arenaBack'], [221, 'prom5'], [266, 'prom5'], [282, 'arenaFront'], [392, 'arenaFront'], [412, 'piateta'], [470, 'gateSE']],
};

export const FRIENDS = [
  {
    id: 'andrei', name: 'Andrei Popescu', initials: 'AP', color: '#FF5FB4', sharing: true,
    itinerary: [[0, 'gateNW'], [40, 'ber'], [100, 'prom3'], [175, 'arenaC'], [275, 'arenaC'], [300, 'foodE'], [330, 'piateta'], [420, 'piateta'], [470, 'gateSE']],
  },
  {
    id: 'ioana', name: 'Ioana Marin', initials: 'IM', color: '#ADE2FF', sharing: true,
    itinerary: [[0, 'gateSE'], [50, 'east3'], [110, 'bFront'], [180, 'arenaN'], [270, 'arenaE'], [300, 'east2'], [330, 'piateta'], [430, 'piateta'], [470, 'gateNW']],
  },
  {
    id: 'vlad', name: 'Vlad Ionescu', initials: 'VI', color: '#F5D547', sharing: true,
    itinerary: [[0, 'prom1'], [60, 'funS'], [120, 'circleW'], [180, 'arenaW'], [280, 'jMid'], [320, 'park1'], [400, 'park1'], [460, 'gateNW']],
  },
  {
    id: 'maria', name: 'Maria Dumitru', initials: 'MD', color: '#3DDC97', sharing: true,
    itinerary: [[0, 'east4'], [70, 'hypeC'], [150, 'foolF'], [210, 'lawnMid'], [270, 'foodW'], [330, 'prom5'], [380, 'bFront'], [470, 'east5']],
  },
  {
    id: 'radu', name: 'Radu Constantin', initials: 'RC', color: '#B98BFF', sharing: false,
    itinerary: [[0, 'prom4']],
  },
];
