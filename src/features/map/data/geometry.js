// Geometria de bază a stațiunii NIBIRU (teren, alei, clădiri, vegetație, decor).
//
// Reconstruită manual după "Harta oficială 2026" (nibiru.net/harta), în
// coordonatele din constants.js (1 u ≈ 0,5 m). Proporțiile, orientarea și
// pozițiile relative respectă harta oficială; precizia metrică NU e validată
// (spec. §03: necesită planuri / coordonate oficiale).
//
// Structură:
//   TERRAIN    – poligoane de sol (mare, plajă, complex, peluze, piețe, terenuri)
//   ALLEYS     – alei desenate peste peluze (polilinii cu lățime)
//   BUILDINGS  – amprente extrudate în 3D: { id, poly, h, color, poiId? }
//   TREES/PALMS – vegetație generată determinist
//   PLANETS    – planetele decorative din Muzeul Planetelor (sfere billboard)
//   DECOR      – elemente plate (cale ferată, parcare, corturi, logo arenă…)

// ---------- utilitare de generare (rulează o singură dată, la import) ----------

function rng(seed) {
  // mulberry32 — determinist, ca harta să arate identic la fiecare pornire
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

// Dreptunghi rotit în jurul centrului (cx, cy).
function orientedRect(cx, cy, w, h, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

function regularPolygon(cx, cy, r, sides, start = 0) {
  return Array.from({ length: sides }, (_, i) => {
    const a = start + (i / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

// Bandă în formă de arc (pentru peluzele curbe din food court).
function arcBand(cx, cy, r1, r2, a1, a2, steps = 18) {
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const a = a1 + ((a2 - a1) * i) / steps;
    outer.push([cx + Math.cos(a) * r2, cy + Math.sin(a) * r2]);
    inner.push([cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]);
  }
  return [...outer, ...inner.reverse()];
}

// Puncte de-a lungul unei polilinii (pentru garduri vii / rânduri de copaci).
function alongLine(points, spacing, jitter, seed) {
  const rand = rng(seed);
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.round(len / spacing));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({
        x: x1 + (x2 - x1) * t + (rand() - 0.5) * jitter,
        y: y1 + (y2 - y1) * t + (rand() - 0.5) * jitter,
        r: 8 + rand() * 6,
      });
    }
  }
  return out;
}

function cluster(cx, cy, radius, count, seed) {
  const rand = rng(seed);
  return Array.from({ length: count }, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * radius;
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: 9 + rand() * 7 };
  });
}

const DEG = Math.PI / 180;

// ---------- TEREN ----------

// Zona pietonală a complexului (nisip/pavaj). Heatmap-ul e limitat la ea (spec. §05).
export const COMPLEX_OUTLINE = [
  [22, 236], [240, 228], [520, 246], [690, 286], [760, 326], [1290, 318], [1390, 300],
  [1418, 330], [1424, 700], [1430, 1000], [1440, 1230], [1450, 1300], [1150, 1302],
  [1100, 1284], [500, 1294], [120, 1282], [40, 1252], [22, 1200],
];

// Linia țărmului (de la nord la sud).
const SHORE = [
  [1480, -80], [1470, 120], [1476, 260], [1460, 420], [1450, 560], [1463, 700],
  [1454, 830], [1472, 960], [1489, 1100], [1497, 1240], [1508, 1440],
];

// Zonele pe care se poate merge — limita heatmap-ului (complexul + plaja, fără mare).
export const WALKABLE = [
  COMPLEX_OUTLINE,
  [[1392, 300], [1418, 600], [1424, 900], [1432, 1150], [1446, 1300], ...SHORE.slice(1, 10).reverse()],
];

export const TERRAIN = {
  sea: [...SHORE, [1700, 1440], [1700, -80]],
  beach: [[1392, -80], [1396, 300], [1418, 600], [1424, 900], [1432, 1150], [1446, 1440], [1700, 1440], [1700, -80]],
  complex: COMPLEX_OUTLINE,
  // Peluze (verzi) în interiorul complexului
  lawns: [
    // Parcul planetelor (sud-vest)
    [[50, 706], [175, 706], [255, 692], [300, 646], [345, 626], [560, 626], [602, 660],
      [606, 1214], [560, 1246], [110, 1246], [56, 1200]],
    // Peluzele centrale (între coloana J și food court)
    [[706, 694], [928, 694], [928, 898], [706, 898]],
    // Arcele verzi din food court
    arcBand(930, 700, 150, 168, -72 * DEG, 42 * DEG),
    arcBand(930, 700, 192, 214, -66 * DEG, 30 * DEG),
    // Fâșia verde dintre Fashion Street și plajă
    [[1240, 600], [1290, 596], [1316, 1100], [1262, 1120]],
    // Peluza din fața Central Stage
    [[1040, 418], [1112, 414], [1120, 488], [1046, 494]],
    // Peluze mici lângă Berărie
    [[292, 452], [330, 452], [330, 562], [292, 562]],
    [[176, 572], [290, 572], [290, 604], [176, 604]],
    // Garduri vii nordice
    [[720, 340], [1000, 336], [1000, 372], [720, 376]],
    [[600, 906], [640, 906], [640, 1010], [600, 1010]],
    [[900, 906], [936, 906], [936, 1010], [900, 1010]],
  ],
  // Suprafețe pavate (mai deschise decât nisipul)
  plazas: [
    rect(165, 430, 125, 130), // Piața Berăriei
    [[640, 916], [900, 916], [906, 1112], [636, 1112]], // Arena — zona publicului
    regularPolygon(975, 750, 56, 28), // Piațeta NIBIRU
    rect(940, 912, 172, 272), // Hype Play
    rect(330, 290, 175, 132), // Parc de distracții
  ],
  // Cercurile verzi din intersecții
  roundabouts: [
    { x: 313, y: 615, r: 22 },
    { x: 352, y: 852, r: 26 },
    { x: 650, y: 655, r: 20 },
  ],
  courts: [
    { poly: rect(555, 520, 56, 56), color: 'court', lines: true }, // baschet
    { poly: rect(620, 520, 60, 56), color: 'padel', lines: true }, // padel
    { poly: regularPolygon(210, 655, 30, 24), color: 'rink', lines: false }, // roller rink
  ],
  camping: [[130, 20], [700, 20], [700, 215], [130, 215]],
  // Context exterior (vest de calea ferată)
  parking: [[-380, -60], [-40, -60], [-40, 130], [-380, 130]],
  busStation: [[-300, 150], [-60, 150], [-60, 320], [-300, 320]],
  roads: [
    { points: [[-380, 340], [-20, 340]], width: 34 }, // drum de acces
    { points: [[1080, 1330], [1180, 1312], [1460, 1316]], width: 26 }, // Str. Henri Coandă
  ],
  town: [[60, 1318], [1460, 1322], [1460, 1440], [60, 1440]],
};

// ---------- ALEI (peste peluze) ----------

export const ALLEYS = [
  // Parcul planetelor — aleile curbe
  { points: [[313, 636], [300, 700], [306, 780], [340, 836]], width: 20 },
  { points: [[372, 866], [420, 930], [500, 970], [604, 986]], width: 20 },
  { points: [[372, 838], [430, 790], [520, 730], [604, 690]], width: 18 },
  { points: [[330, 870], [250, 960], [180, 1080], [120, 1230]], width: 14 },
  // Peluzele centrale
  { points: [[818, 698], [712, 896]], width: 14 },
  { points: [[818, 698], [924, 896]], width: 14 },
  { points: [[708, 804], [770, 804]], width: 10 },
  { points: [[866, 804], [926, 804]], width: 10 },
  // Fâșia estică — acces la plajă
  { points: [[1262, 720], [1300, 720], [1420, 730]], width: 14 },
  { points: [[1272, 980], [1310, 980], [1430, 990]], width: 14 },
];

// ---------- CLĂDIRI ----------
// color: cheie din paleta engine/palette.js. h în unități (≈ 0,5 m).

const majorBuildings = [
  // A — NIBIRU Arena: scena principală + aripi LED + zone VIP
  { id: 'arena-stage', poly: [[690, 1118], [850, 1118], [862, 1186], [678, 1186]], h: 44, color: 'magenta', poiId: 'arena' },
  { id: 'arena-wing-w', poly: rect(598, 1140, 82, 24), h: 26, color: 'dark' },
  { id: 'arena-wing-e', poly: rect(860, 1140, 82, 24), h: 26, color: 'dark' },
  { id: 'arena-vip-w', poly: rect(622, 1016, 44, 54), h: 12, color: 'lilac' },
  { id: 'arena-vip-e', poly: rect(860, 1010, 42, 54), h: 12, color: 'lilac' },
  // B — Central Stage (orientată NV–SE, ca pe harta oficială)
  { id: 'central-stage', poly: [[1150, 378], [1180, 356], [1316, 466], [1290, 500]], h: 46, color: 'magenta', poiId: 'central-stage' },
  { id: 'central-stage-tower', poly: orientedRect(1112, 404, 18, 18, 38 * DEG), h: 30, color: 'dark' },
  // C — Berăria NIBIRU
  { id: 'berarie', poly: rect(172, 440, 100, 46), h: 18, color: 'pink', poiId: 'berarie' },
  { id: 'berarie-bar', poly: rect(205, 530, 60, 22), h: 8, color: 'lilac' },
  // D — The Fool (semicerc)
  { id: 'the-fool', poly: regularPolygon(988, 878, 46, 14, Math.PI).slice(0, 8), h: 14, color: 'pink', poiId: 'the-fool' },
  // I — NIBIRU Space Theatre (dom)
  { id: 'space-theatre', poly: regularPolygon(952, 712, 24, 14), h: 22, color: 'blue', poiId: 'space-theatre' },
  // Spital / prim ajutor
  { id: 'hospital', poly: rect(80, 586, 86, 104), h: 14, color: 'purple', poiId: 'first-aid' },
  // Lidl
  { id: 'lidl', poly: rect(1272, 522, 92, 72), h: 16, color: 'pink', poiId: 'lidl' },
  // E — Hype Play
  { id: 'hype-main', poly: rect(958, 1040, 94, 46), h: 16, color: 'dark', poiId: 'hype-play' },
  { id: 'hype-dome', poly: regularPolygon(962, 936, 20, 12), h: 16, color: 'pink' },
  { id: 'hype-bus', poly: orientedRect(1086, 1010, 26, 96, -8 * DEG), h: 10, color: 'pink' },
  { id: 'hype-stand', poly: rect(944, 990, 56, 24), h: 8, color: 'lilac' },
  { id: 'hype-south', poly: rect(950, 1140, 70, 34), h: 8, color: 'lilac' },
  // F — Parc de distracții
  { id: 'fun-coaster', poly: orientedRect(318, 380, 70, 16, -32 * DEG), h: 20, color: 'magenta', poiId: 'amusement-park' },
  { id: 'fun-kiosk', poly: rect(428, 380, 74, 36), h: 10, color: 'pink' },
  { id: 'fun-ride', poly: regularPolygon(452, 318, 22, 12), h: 12, color: 'lilac' },
  // H — Roata panoramică (bază)
  { id: 'ferris-base', poly: rect(350, 654, 40, 30), h: 10, color: 'pink', poiId: 'ferris-wheel' },
  // Acces Rapid NV + Pavilion sud-vest + toalete
  { id: 'gate-nw', poly: rect(190, 300, 36, 70), h: 12, color: 'sand' },
  { id: 'pavilion-sw', poly: regularPolygon(225, 1130, 52, 10), h: 18, color: 'pink' },
  { id: 'wc-nw', poly: rect(100, 462, 38, 34), h: 9, color: 'white', poiId: 'wc-nw' },
  { id: 'wc-north', poly: rect(966, 386, 54, 34), h: 9, color: 'white', poiId: 'wc-north' },
  { id: 'wc-arena', poly: rect(878, 974, 36, 32), h: 9, color: 'white', poiId: 'wc-arena' },
  { id: 'police', poly: rect(1204, 1072, 22, 30), h: 9, color: 'blue' },
  { id: 'gate-se', poly: orientedRect(1238, 1176, 22, 70, 30 * DEG), h: 12, color: 'sand' },
  // Exterior: gara, stația de autobuz
  { id: 'station', poly: rect(-216, 1268, 120, 52), h: 14, color: 'sand' },
  { id: 'bus-canopy-1', poly: orientedRect(-200, 230, 120, 18, -28 * DEG), h: 8, color: 'lilac' },
  { id: 'bus-canopy-2', poly: orientedRect(-130, 270, 120, 18, -28 * DEG), h: 8, color: 'lilac' },
];

// Standuri (food corner, Fashion Street, Promenadă) — generate pe rânduri.
function stallRow(prefix, x0, x1, y, step, w, h, color) {
  const out = [];
  let i = 0;
  for (let x = x0; x <= x1; x += step) {
    out.push({ id: `${prefix}-${i++}`, poly: rect(x, y, w, h), h: 6, color });
  }
  return out;
}

function stallArc(prefix, cx, cy, r, a1, a2, step, color) {
  const out = [];
  let i = 0;
  for (let a = a1; a <= a2 + 1e-6; a += step) {
    out.push({
      id: `${prefix}-${i++}`,
      poly: orientedRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 13, 20, a),
      h: 6,
      color,
    });
  }
  return out;
}

const stalls = [
  ...stallRow('north-a', 592, 682, 398, 30, 22, 14, 'pink'),
  ...stallRow('north-b', 728, 952, 398, 32, 24, 14, 'pink'),
  ...stallRow('food-a', 716, 944, 552, 26, 18, 12, 'lilac'),
  ...stallRow('food-b', 790, 944, 590, 26, 18, 12, 'pink'),
  ...stallRow('food-c', 706, 946, 636, 24, 17, 12, 'pink'),
  ...stallRow('food-d', 726, 918, 664, 24, 17, 12, 'lilac'),
  ...stallRow('shops-a', 360, 520, 498, 22, 16, 12, 'lilac'),
  ...stallArc('arc-out', 930, 700, 180, -68 * DEG, 40 * DEG, 8 * DEG, 'pink'),
  ...stallArc('arc-in', 930, 700, 140, -64 * DEG, 36 * DEG, 10 * DEG, 'lilac'),
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `fashion-${i}`,
    poly: rect(1206, 604 + i * 30, 14, 20),
    h: 6,
    color: i % 2 ? 'lilac' : 'pink',
  })),
];

// Casele din Costinești (context, sud) și camping-ul (nord)
const town = (() => {
  const rand = rng(7);
  const out = [];
  for (let x = 90; x < 1420; x += 58) {
    const w = 28 + rand() * 20;
    out.push({ id: `town-${x}`, poly: rect(x, 1340 + rand() * 20, w, 26 + rand() * 18), h: 8 + rand() * 10, color: 'town' });
  }
  return out;
})();

export const BUILDINGS = [...majorBuildings, ...stalls, ...town];

// ---------- VEGETAȚIE ----------

export const TREES = [
  // Garduri vii pe contur
  ...alongLine([[44, 300], [44, 1230]], 20, 10, 1),
  ...alongLine([[236, 286], [520, 290], [690, 322]], 22, 10, 2),
  ...alongLine([[720, 356], [1380, 352]], 26, 8, 3),
  ...alongLine([[1392, 360], [1400, 1180]], 22, 10, 4),
  ...alongLine([[70, 1240], [590, 1240]], 22, 8, 5),
  ...alongLine([[600, 1200], [940, 1200]], 30, 6, 6),
  ...alongLine([[1250, 610], [1290, 1100]], 26, 14, 7),
  ...alongLine([[345, 620], [590, 620]], 24, 8, 8),
  ...alongLine([[160, 410], [160, 430], [300, 430]], 22, 8, 9),
  // Pâlcuri în parc și în jurul scenei B
  ...cluster(120, 820, 60, 16, 10),
  ...cluster(130, 1020, 70, 18, 11),
  ...cluster(420, 1180, 60, 12, 12),
  ...cluster(1080, 440, 34, 9, 13),
  ...cluster(1180, 560, 40, 8, 14),
  ...cluster(540, 1120, 40, 8, 15),
  ...cluster(1350, 640, 40, 10, 16),
  ...cluster(1340, 920, 50, 12, 17),
  // Camping și exterior
  ...alongLine([[60, -40], [60, 220]], 22, 10, 18),
  ...alongLine([[-360, 140], [-60, 140]], 30, 10, 19),
  ...alongLine([[-36, 400], [-36, 1240]], 34, 10, 20),
];

export const PALMS = [
  ...alongLine([[628, 930], [628, 1100]], 34, 4, 30),
  ...alongLine([[912, 930], [912, 1100]], 34, 4, 31),
  { x: 720, y: 960, r: 16 },
  { x: 800, y: 958, r: 16 },
  ...alongLine([[612, 900], [690, 900]], 30, 4, 32),
];

// ---------- PLANETE (Muzeul Planetelor) ----------
// ring: inel (Saturn). Culorile sunt cele de pe harta oficială.
export const PLANETS = [
  { x: 245, y: 830, r: 36, colors: ['#FFB547', '#E0662B'] },
  { x: 205, y: 950, r: 22, colors: ['#E8E1D7', '#9C8F86'], ring: true },
  { x: 357, y: 975, r: 30, colors: ['#B35B4D', '#5A2620'] },
  { x: 465, y: 786, r: 30, colors: ['#FF7EB6', '#C2185B'] },
  { x: 556, y: 810, r: 27, colors: ['#D9A066', '#7B4A26'] },
  { x: 465, y: 876, r: 21, colors: ['#B3B8FF', '#5A5FC8'] },
  { x: 388, y: 786, r: 14, colors: ['#BDF3E5', '#4BA38C'] },
  { x: 446, y: 720, r: 20, colors: ['#C27A5A', '#5B2E22'] },
  { x: 518, y: 715, r: 16, colors: ['#FFE48A', '#D6A92B'] },
  { x: 550, y: 916, r: 17, colors: ['#3E56D9', '#1B2780'] },
];

// ---------- DECOR plat ----------
export const DECOR = {
  rail: { x: -8, y1: -80, y2: 1440 },
  platform: rect(-40, 1180, 18, 200),
  arenaLogo: { x: 768, y: 1022, r: 44 },
  ferrisWheel: { x: 386, y: 356, r: 34 },
  tents: (() => {
    const out = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 12; col++) {
        out.push({ x: 160 + col * 44 + (row % 2) * 18, y: 40 + row * 36, w: 26, h: 14 });
      }
    }
    return out;
  })(),
  parkingRows: Array.from({ length: 4 }, (_, i) => ({ x1: -360, x2: -60, y: -30 + i * 40 })),
  // Tiroliana Lidl (linie decorativă, de la turn la turn)
  zipline: [[490, 645], [618, 778]],
};
