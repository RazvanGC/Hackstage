// Legătura dintre id-urile folosite în restul aplicației (Home, previews — src/data/mock.js)
// și obiectele hărții. Home deschide harta cu ?area=<id>; aici traducem id-ul în
// selecția potrivită (POI sau zonă). Id-urile necunoscute cad pe căutarea directă.
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';

const AREA_TO_MAP = {
  // zone / locații
  promenada: { type: 'zone', id: 'z-prom-n' },
  beraria: { type: 'poi', id: 'berarie' },
  arena: { type: 'poi', id: 'arena' },
  parc: { type: 'poi', id: 'amusement-park' },
  planete: { type: 'poi', id: 'planet-museum' },
  thefool: { type: 'poi', id: 'the-fool' },
  hype: { type: 'poi', id: 'hype-play' },
  gate: { type: 'poi', id: 'gate-nw' },
  // restaurante
  kfc: { type: 'poi', id: 'kfc' },
  tacobell: { type: 'poi', id: 'taco-bell' },
  burgerfactory: { type: 'poi', id: 'burgr' },
  // restaurante care nu au (încă) un POI pe hartă → cel mai apropiat de același tip
  trevi: { type: 'poi', id: 'pizza-mafia' },
  baneasa: { type: 'poi', id: 'dabo' },
  splendid: { type: 'poi', id: 'la-mici' },
  cartofisserie: { type: 'poi', id: 'la-mici' },
};

export function selectionForArea(areaId) {
  if (!areaId) return null;
  if (AREA_TO_MAP[areaId]) return AREA_TO_MAP[areaId];
  if (poiById[areaId]) return { type: 'poi', id: areaId };
  if (zoneById[areaId]) return { type: 'zone', id: areaId };
  return null;
}
