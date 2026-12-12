// Categoriile de puncte de interes + filtrele rapide din bara de sus (spec. §09).
// `icon` = cheie din engine/iconPaths.js (desenată în Skia) și numele iconiței lucide (UI).
import { crowdColors } from '../../../theme';

export const CATEGORIES = {
  stage: { label: 'Scenă', filter: 'music', icon: 'music', color: '#FF5FB4' },
  music: { label: 'Music spot', filter: 'music', icon: 'partyPopper', color: '#FF7EC8' },
  show: { label: 'Spectacol', filter: 'music', icon: 'drama', color: '#E07BFF' },
  food: { label: 'Restaurant', filter: 'food', icon: 'utensils', color: '#FFB547' },
  bar: { label: 'Bar', filter: 'bars', icon: 'beer', color: '#B98BFF' },
  cafe: { label: 'Cafenea', filter: 'bars', icon: 'coffee', color: '#D9A066' },
  wc: { label: 'Toalete', filter: 'toilets', icon: 'toilet', color: '#5BD1F5' },
  shop: { label: 'Magazin', filter: 'shopping', icon: 'shoppingBag', color: '#FF8FA3' },
  attraction: { label: 'Atracție', filter: 'fun', icon: 'ferrisWheel', color: '#3DDC97' },
  sport: { label: 'Sport', filter: 'fun', icon: 'dumbbell', color: '#7CE0A3' },
  gaming: { label: 'Gaming', filter: 'fun', icon: 'gamepad2', color: '#62E0C8' },
  firstAid: { label: 'Prim ajutor', filter: 'services', icon: 'cross', color: crowdColors.veryBusy },
  info: { label: 'Informații', filter: 'services', icon: 'info', color: '#ADE2FF' },
  entrance: { label: 'Intrare / ieșire', filter: 'services', icon: 'logIn', color: '#FFA0D1' },
  topup: { label: 'Top-up', filter: 'services', icon: 'wallet', color: '#F5D547' },
  locker: { label: 'Locker', filter: 'services', icon: 'lock', color: '#C9B8FF' },
  wristband: { label: 'Ridicare brățări', filter: 'services', icon: 'ticket', color: '#FFA0D1' },
  transport: { label: 'Transport', filter: 'services', icon: 'bus', color: '#ADE2FF' },
  parking: { label: 'Parcare', filter: 'services', icon: 'squareParking', color: '#ADE2FF' },
  camping: { label: 'Camping', filter: 'services', icon: 'tent', color: '#7CE0A3' },
  security: { label: 'Siguranță', filter: 'services', icon: 'shield', color: '#ADE2FF' },
  vip: { label: 'VIP', filter: 'services', icon: 'crown', color: '#F5D547' },
  meeting: { label: 'Punct de întâlnire', filter: 'services', icon: 'users', color: '#FFA0D1' },
  quiet: { label: 'Zonă liniștită', filter: 'quiet', icon: 'trees', color: '#3DDC97' },
};

export const FILTERS = [
  { id: 'all', label: 'Toate' },
  { id: 'music', label: 'Muzică' },
  { id: 'food', label: 'Mâncare' },
  { id: 'bars', label: 'Baruri' },
  { id: 'toilets', label: 'Toalete' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'fun', label: 'Distracție' },
  { id: 'friends', label: 'Prieteni' },
  { id: 'services', label: 'Servicii' },
  { id: 'quiet', label: 'Zone liniștite' },
];

export const categoryOf = (poi) => CATEGORIES[poi.category];
