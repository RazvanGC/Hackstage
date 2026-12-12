// Legătura dintre id-urile folosite în restul aplicației (Home, previews — src/data/mock.js)
// și obiectele hărții. Home deschide harta cu ?area=<id>; aici traducem id-ul în
// selecția potrivită (POI sau zonă). Id-urile necunoscute cad pe căutarea directă.
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';

const AREA_TO_MAP = {
  // zone / locații
  // Promenada = scena ei (NIBIRU Central Stage): acolo sunt concertele și story-urile
  promenada: { type: 'poi', id: 'central-stage' },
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
  // standurile reale din harta oficială (Treevi/Bao House, Shaormeria Băneasă, Splendid Chicken, Cartofisserie)
  trevi: { type: 'poi', id: 'treevi' },
  baneasa: { type: 'poi', id: 'baneasa' },
  splendid: { type: 'poi', id: 'splendid' },
  cartofisserie: { type: 'poi', id: 'cartofisserie' },
};

export function selectionForArea(areaId) {
  if (!areaId) return null;
  if (AREA_TO_MAP[areaId]) return AREA_TO_MAP[areaId];
  if (poiById[areaId]) return { type: 'poi', id: areaId };
  if (zoneById[areaId]) return { type: 'zone', id: areaId };
  return null;
}
