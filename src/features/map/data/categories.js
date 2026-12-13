// Categoriile de puncte de interes + filtrele rapide din bara de sus (spec. §09).
// `icon` = cheie din engine/iconPaths.js (desenată în Skia) și numele iconiței lucide (UI).
// Paleta: roz doar pentru muzică; logistica (intrări, transport, servicii) e neutră,
// ca harta să nu fie o mare de roz și locurile importante să iasă în evidență.
// Categoriile urmează legenda hărții oficiale NIBIRU (mâncare, cafea, shopping, beauty,
// nightlife, distracție, servicii); culorile sunt adaptate fundalului nostru de noapte.

export const CATEGORIES = {
  stage: { label: 'Scenă', filter: 'music', icon: 'music', color: '#FF5FB4' },
  music: { label: 'Music spot', filter: 'music', icon: 'partyPopper', color: '#FF5FB4' },
  show: { label: 'Spectacol', filter: 'music', icon: 'drama', color: '#C77DFF' },
  food: { label: 'Restaurant', filter: 'food', icon: 'utensils', color: '#FFB547' },
  bar: { label: 'Bar', filter: 'bars', icon: 'beer', color: '#9B8CFF' },
  cafe: { label: 'Cafenea', filter: 'coffee', icon: 'coffee', color: '#C8956A' },
  wc: { label: 'Toalete', filter: 'toilets', icon: 'toilet', color: '#5BD1F5' },
  shop: { label: 'Magazin', filter: 'shopping', icon: 'shoppingBag', color: '#A98BFF' },
  beauty: { label: 'Beauty', filter: 'beauty', icon: 'sparkles', color: '#F08CC8' },
  attraction: { label: 'Atracție', filter: 'fun', icon: 'ferrisWheel', color: '#3DDC97' },
  sport: { label: 'Sport', filter: 'fun', icon: 'dumbbell', color: '#3DDC97' },
  gaming: { label: 'Gaming', filter: 'fun', icon: 'gamepad2', color: '#3DDC97' },
  firstAid: { label: 'Prim ajutor', filter: 'services', icon: 'cross', color: '#FF5A5F' },
  info: { label: 'Informații', filter: 'services', icon: 'info', color: '#E6E1F0' },
  entrance: { label: 'Intrare / ieșire', filter: 'services', icon: 'logIn', color: '#E6E1F0' },
  topup: { label: 'Top-up', filter: 'services', icon: 'wallet', color: '#E6E1F0' },
  locker: { label: 'Locker', filter: 'services', icon: 'lock', color: '#E6E1F0' },
  wristband: { label: 'Ridicare brățări', filter: 'services', icon: 'ticket', color: '#E6E1F0' },
  transport: { label: 'Transport', filter: 'services', icon: 'bus', color: '#E6E1F0' },
  parking: { label: 'Parcare', filter: 'services', icon: 'squareParking', color: '#E6E1F0' },
  camping: { label: 'Camping', filter: 'services', icon: 'tent', color: '#E6E1F0' },
  security: { label: 'Siguranță', filter: 'services', icon: 'shield', color: '#E6E1F0' },
  vip: { label: 'VIP', filter: 'services', icon: 'crown', color: '#E6E1F0' },
  meeting: { label: 'Punct de întâlnire', filter: 'services', icon: 'users', color: '#E6E1F0' },
  quiet: { label: 'Zonă liniștită', filter: 'quiet', icon: 'trees', color: '#3DDC97' },
};

export const FILTERS = [
  { id: 'all', label: 'Toate' },
  { id: 'music', label: 'Muzică' },
  { id: 'food', label: 'Mâncare' },
  { id: 'transport', label: 'Transport' }, // gara și stațiile de autobuz: doar ele, încadrate pe ecran
  { id: 'bars', label: 'Baruri' },
  { id: 'coffee', label: 'Cafea' },
  { id: 'toilets', label: 'Toalete' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'beauty', label: 'Beauty' },
  { id: 'fun', label: 'Distracție' },
  { id: 'friends', label: 'Prieteni' },
  { id: 'services', label: 'Servicii' },
  { id: 'quiet', label: 'Zone liniștite' },
];

export const categoryOf = (poi) => CATEGORIES[poi.category];
