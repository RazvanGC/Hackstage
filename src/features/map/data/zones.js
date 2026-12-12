// Zonele de aglomerație acoperă TOT complexul (spec. §05), nu doar scenele.
//   capacity – persoane la 100% ocupare (densitatea e relativă la capacitate,
//              deci 100 de oameni la o toaletă pot fi "mai aglomerat" decât 1.000 la arenă)
//   group    – curba de scenariu folosită de simulator (sim/scenario.js)
//   scale    – cât de "fierbinte" e zona față de curba grupului
//   r        – raza petei de heatmap (unități de lume)
// Valorile sunt DEMONSTRATIVE.

export const ZONES = [
  // Scene și muzică
  { id: 'z-arena', name: 'NIBIRU Arena', x: 768, y: 1030, r: 150, capacity: 12000, group: 'arena', scale: 1 },
  { id: 'z-central', name: 'Central Stage', x: 1110, y: 470, r: 115, capacity: 5000, group: 'stage', scale: 1 },
  { id: 'z-berarie', name: 'Berăria NIBIRU', x: 225, y: 500, r: 85, capacity: 900, group: 'promenade', scale: 0.85 },
  { id: 'z-piateta', name: 'Piațeta NIBIRU (DJ Corner)', x: 975, y: 750, r: 72, capacity: 600, group: 'dj', scale: 1 },
  { id: 'z-thebus', name: 'The Bus (DJ Corner)', x: 440, y: 676, r: 58, capacity: 350, group: 'dj', scale: 0.9 },
  { id: 'z-eclipse', name: 'Eclipse Music Spot', x: 520, y: 560, r: 55, capacity: 300, group: 'dj', scale: 0.8 },
  { id: 'z-fool', name: 'The Fool', x: 990, y: 862, r: 52, capacity: 400, group: 'show', scale: 1 },
  // Promenadă și shopping
  { id: 'z-prom-nw', name: 'Promenada Nord-Vest', x: 420, y: 455, r: 120, capacity: 2500, group: 'promenade', scale: 0.85 },
  { id: 'z-prom-n', name: 'Promenada Nord', x: 760, y: 450, r: 130, capacity: 3000, group: 'promenade', scale: 1 },
  { id: 'z-prom-ne', name: 'Promenada Nord-Est', x: 1010, y: 450, r: 100, capacity: 2000, group: 'promenade', scale: 0.95 },
  { id: 'z-prom-e', name: 'Promenada Est', x: 1180, y: 720, r: 115, capacity: 2200, group: 'promenade', scale: 0.9 },
  { id: 'z-fashion', name: 'Fashion Street', x: 1190, y: 960, r: 110, capacity: 1800, group: 'shop', scale: 1 },
  { id: 'z-lidl', name: 'Lidl', x: 1318, y: 558, r: 62, capacity: 250, group: 'shop', scale: 0.9 },
  // Food court
  { id: 'z-food', name: 'Food Corner', x: 830, y: 610, r: 125, capacity: 2400, group: 'food', scale: 1 },
  { id: 'z-food-arc', name: 'Food Arc', x: 1055, y: 690, r: 105, capacity: 1600, group: 'food', scale: 0.9 },
  { id: 'z-food-north', name: 'Food Row Nord', x: 780, y: 405, r: 95, capacity: 1200, group: 'food', scale: 0.95 },
  // Toalete (capacitate mică → se aglomerează repede)
  { id: 'z-wc-nw', name: 'Toalete Nord-Vest', x: 119, y: 479, r: 36, capacity: 60, group: 'wc', scale: 0.85 },
  { id: 'z-wc-north', name: 'Toalete Promenadă', x: 993, y: 403, r: 38, capacity: 80, group: 'wc', scale: 1 },
  { id: 'z-wc-arena', name: 'Toalete Arena', x: 896, y: 990, r: 36, capacity: 70, group: 'wc', scale: 1.05 },
  // Acces
  { id: 'z-gate-nw', name: 'Acces Rapid Nord-Vest', x: 100, y: 310, r: 75, capacity: 800, group: 'access', scale: 1 },
  { id: 'z-gate-se', name: 'Acces Rapid Sud-Est', x: 1285, y: 1180, r: 75, capacity: 800, group: 'access', scale: 0.9 },
  // Distracție
  { id: 'z-fun', name: 'Parc de distracții', x: 415, y: 360, r: 95, capacity: 1200, group: 'fun', scale: 1 },
  { id: 'z-hype', name: 'Hype Play', x: 1025, y: 1050, r: 105, capacity: 1500, group: 'fun', scale: 0.95 },
  { id: 'z-sport', name: 'Terenuri de sport', x: 615, y: 548, r: 50, capacity: 200, group: 'fun', scale: 0.7 },
  // Liniște / relaxare
  { id: 'z-park', name: 'Parcul Planetelor', x: 300, y: 960, r: 210, capacity: 3000, group: 'quiet', scale: 1, quiet: true },
  { id: 'z-planets', name: 'Muzeul Planetelor', x: 470, y: 800, r: 115, capacity: 1200, group: 'quiet', scale: 1.4, quiet: true },
  { id: 'z-lawns', name: 'Peluzele centrale', x: 818, y: 800, r: 105, capacity: 1500, group: 'quiet', scale: 1.6, quiet: true },
  { id: 'z-beach', name: 'Plaja NIBIRU', x: 1425, y: 820, r: 140, capacity: 4000, group: 'beach', scale: 1 },
  // Alei de legătură (densitatea "curge" pe aici după concerte)
  { id: 'z-alley-j', name: 'Aleea Tirolianei', x: 650, y: 760, r: 70, capacity: 700, group: 'flow', scale: 1 },
  { id: 'z-alley-arena', name: 'Aleea Arenei', x: 900, y: 905, r: 80, capacity: 900, group: 'flow', scale: 1 },
];

export const zoneById = Object.fromEntries(ZONES.map((z) => [z.id, z]));
