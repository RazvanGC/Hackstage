// Zonele de aglomerație acoperă TOT complexul (spec. §05), nu doar scenele.
//   capacity – persoane la 100% ocupare (densitatea e relativă la capacitate,
//              deci 100 de oameni la o toaletă pot fi "mai aglomerat" decât 1.000 la arenă)
//   group    – curba de scenariu folosită de simulator (sim/scenario.js)
//   scale    – cât de "fierbinte" e zona față de curba grupului
//   r        – raza petei de heatmap (unități de lume)
// Capacitățile sunt DEMONSTRATIVE; centrele și razele stau pe locurile reale din
// harta oficială (data/official/venue.js), în coordonatele proiectate.

export const ZONES = [
  // Scene și muzică
  { id: 'z-arena', name: 'NIBIRU Arena', x: 630, y: 635, r: 105, capacity: 12000, group: 'arena', scale: 1 },
  { id: 'z-central', name: 'Central Stage', x: 935, y: 225, r: 72, capacity: 5000, group: 'stage', scale: 1 },
  { id: 'z-berarie', name: 'Beer Garden · Scena 01', x: 190, y: 215, r: 62, capacity: 900, group: 'promenade', scale: 0.85 },
  { id: 'z-piateta', name: 'Piațeta The Fool', x: 735, y: 470, r: 42, capacity: 600, group: 'dj', scale: 1 },
  { id: 'z-thebus', name: 'The Bus (DJ Corner)', x: 325, y: 362, r: 40, capacity: 350, group: 'dj', scale: 0.9 },
  { id: 'z-eclipse', name: 'Eclipse Music Spot', x: 668, y: 334, r: 38, capacity: 300, group: 'dj', scale: 0.8 },
  { id: 'z-fool', name: 'The Fool', x: 790, y: 496, r: 40, capacity: 400, group: 'show', scale: 1 },
  // Promenadă și shopping
  { id: 'z-prom-nw', name: 'Promenada Nord-Vest', x: 400, y: 200, r: 80, capacity: 2500, group: 'promenade', scale: 0.85 },
  { id: 'z-prom-n', name: 'Promenada Nord', x: 625, y: 182, r: 85, capacity: 3000, group: 'promenade', scale: 1 },
  { id: 'z-prom-ne', name: 'Promenada Nord-Est', x: 835, y: 195, r: 58, capacity: 2000, group: 'promenade', scale: 0.95 },
  { id: 'z-prom-e', name: 'Promenada Est', x: 970, y: 410, r: 70, capacity: 2200, group: 'promenade', scale: 0.9 },
  { id: 'z-fashion', name: 'Aleea Medical (est)', x: 975, y: 585, r: 62, capacity: 1800, group: 'shop', scale: 1 },
  { id: 'z-lidl', name: 'Lidl', x: 1069, y: 264, r: 45, capacity: 250, group: 'shop', scale: 0.9 },
  // Food court
  { id: 'z-food', name: 'Food Corner (KFC · Taco Bell)', x: 690, y: 300, r: 80, capacity: 2400, group: 'food', scale: 1 },
  { id: 'z-food-arc', name: 'Food Arc (Meat Inc · Pokka)', x: 870, y: 380, r: 62, capacity: 1600, group: 'food', scale: 0.9 },
  { id: 'z-food-north', name: 'Food Row Nord (La Mici · Burgr)', x: 650, y: 145, r: 70, capacity: 1200, group: 'food', scale: 0.95 },
  // Toalete (capacitate mică → se aglomerează repede)
  { id: 'z-wc-nw', name: 'WC 1 (Nord-Vest)', x: 107, y: 201, r: 24, capacity: 60, group: 'wc', scale: 0.85 },
  { id: 'z-wc-north', name: 'WC (Promenadă)', x: 809, y: 145, r: 24, capacity: 80, group: 'wc', scale: 1 },
  // Acces
  { id: 'z-gate-nw', name: 'Poarta Acces 1', x: 250, y: 128, r: 42, capacity: 800, group: 'access', scale: 1 },
  { id: 'z-gate-se', name: 'Poarta Acces 2', x: 944, y: 708, r: 42, capacity: 800, group: 'access', scale: 0.9 },
  // Distracție
  { id: 'z-fun', name: 'Parc de distracții', x: 330, y: 110, r: 62, capacity: 1200, group: 'fun', scale: 1 },
  { id: 'z-hype', name: 'Hype Play', x: 855, y: 650, r: 70, capacity: 1500, group: 'fun', scale: 0.95 },
  { id: 'z-sport', name: 'Terenuri de sport', x: 505, y: 258, r: 40, capacity: 200, group: 'fun', scale: 0.7 },
  // Liniște / relaxare
  { id: 'z-park', name: 'Parcul Planetelor', x: 170, y: 560, r: 130, capacity: 3000, group: 'quiet', scale: 1, quiet: true },
  { id: 'z-planets', name: 'Muzeul Planetelor', x: 330, y: 480, r: 70, capacity: 1200, group: 'quiet', scale: 1.4, quiet: true },
  { id: 'z-lawns', name: 'Peluzele centrale', x: 630, y: 470, r: 58, capacity: 1500, group: 'quiet', scale: 1.6, quiet: true },
  { id: 'z-beach', name: 'Plaja Costinești', x: 1490, y: 640, r: 85, capacity: 4000, group: 'beach', scale: 1 },
  // Alei de legătură (densitatea "curge" pe aici după concerte)
  { id: 'z-alley-j', name: 'Aleea Tirolianei', x: 490, y: 440, r: 50, capacity: 700, group: 'flow', scale: 1 },
  { id: 'z-alley-arena', name: 'Aleea Arenei', x: 700, y: 545, r: 52, capacity: 900, group: 'flow', scale: 1 },
];

export const zoneById = Object.fromEntries(ZONES.map((z) => [z.id, z]));
