// Modele 3D individuale pentru obiectivele importante (spec. 2.0 §2–3, rev. 2.1 "miniatură").
//
// O clădire din geometry.js poate avea un MODEL: o listă de piese extrudate,
// fiecare cu propria bază (z0) și propriul vârf (z1). Așa obținem copertine
// suspendate, turnuri, acoperișuri în două ape, ecrane LED — obiectivele se
// recunosc după formă și culoare, nu doar după etichetă.
//
//   { poly, z0, z1, color, top?, layer?, wallColors?, glow?, emissive? }
//     poly       – amprenta CONVEXĂ la z0
//     color      – cheie din engine/palette.js → roofs
//     top        – (loft) poligonul de la z1, cu ACELAȘI număr de vârfuri ca poly;
//                  poate fi degenerat (coamă = 2 puncte distincte, vârf = 1 punct).
//                  Așa se fac acoperișuri în două ape / în patru ape, conuri, cupole.
//     layer      – ordinea de desen în model: întâi stratul mic; în același strat,
//                  piesele se sortează după adâncime (corect la orice rotație).
//                  Fără layer, piesa i are stratul i (ordinea din listă).
//     wallColors – culori per față laterală (dungi pe umbrele, cupole geodezice)
//     glow       – contur neon discret pe acoperiș
//     emissive   – suprafață luminoasă (ecran LED, firmă): pereții nu se umbresc
//
// Reguli de compunere (ca să nu apară artefacte când rotești harta):
//   L0 = sol (podele, blocuri pe sol), L1 = ce stă PE podea, L2+ = acoperișuri.
//   O piesă dintr-un strat mai mare trebuie să stea deasupra / în fața pieselor de dedesubt.
//
// Amprenta clădirii (poly/h din geometry.js) rămâne folosită pentru umbre și
// pentru selecția la tap. Pozițiile sunt după harta oficială 2026 (site 1600×1344 = unități).
//
// ENGINE_LOFT: true dacă engine/extrusion.js știe `top` (fețe înclinate). Pe false,
// acoperișurile se aproximează din 3 trepte (arată ca înainte, merge pe motorul vechi).
import { DEG, orientedRect, rect, regularPolygon } from './shapes';

const ENGINE_LOFT = true;

// ---------- utilitare ----------

const part = (poly, z0, z1, color, extra = {}) => ({ poly, z0, z1, color, ...extra });
const lerpPoly = (a, b, t) => a.map(([x, y], i) => [x + (b[i][0] - x) * t, y + (b[i][1] - y) * t]);
// Atribuie stratul tuturor pieselor (acceptă liste imbricate).
const on = (layer, ...parts) => parts.flat(3).map((p) => ({ ...p, layer }));

// Loft între poly (z0) și top (z1). Fallback: 3 trepte prismatice.
function loft(poly, top, z0, z1, color, extra = {}) {
  if (ENGINE_LOFT) return [part(poly, z0, z1, color, { ...extra, top })];
  const { wallColors, ...rest } = extra;
  return [0, 1, 2].map((i) =>
    part(lerpPoly(poly, top, i / 3), z0 + ((z1 - z0) * i) / 3, z0 + ((z1 - z0) * (i + 1)) / 3, color, rest)
  );
}

// Acoperiș în patru ape peste rect(x, y, w, h); coama pe axa lungă, retrasă cu `hip` la capete.
// hip = 0 → acoperiș în două ape (fronton vertical la capete).
function hipRoof(x, y, w, h, z0, z1, color, { hip = 0.22, ...extra } = {}) {
  const poly = rect(x, y, w, h);
  let top;
  if (w >= h) {
    const r0 = x + w * hip;
    const r1 = x + w * (1 - hip);
    const cy = y + h / 2;
    top = [[r0, cy], [r1, cy], [r1, cy], [r0, cy]];
  } else {
    const r0 = y + h * hip;
    const r1 = y + h * (1 - hip);
    const cx = x + w / 2;
    top = [[cx, r0], [cx, r0], [cx, r1], [cx, r1]];
  }
  return loft(poly, top, z0, z1, color, extra);
}

// Con (cort, umbrelă, acoperiș de carusel) cu n laturi; topR mic ≠ 0 pentru un vârf teșit.
const cone = (cx, cy, r, n, z0, z1, color, extra = {}, topR = 0.6) =>
  loft(regularPolygon(cx, cy, r, n, Math.PI / n), regularPolygon(cx, cy, topR, n, Math.PI / n), z0, z1, color, extra);

// Cupolă din trunchiuri de con: profil [[raza relativă, înălțime relativă], ...] de jos în sus.
function dome(cx, cy, r, n, z0, h, color, extra = {}) {
  const prof = [[1, 0], [0.86, 0.42], [0.56, 0.8], [0.18, 1]];
  const out = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [ra, za] = prof[i];
    const [rb, zb] = prof[i + 1];
    const poly = regularPolygon(cx, cy, r * ra, n, Math.PI / n);
    const top = regularPolygon(cx, cy, r * rb, n, Math.PI / n);
    out.push(...loft(poly, top, z0 + h * za, z0 + h * zb, i === prof.length - 2 && extra.capColor ? extra.capColor : color, {
      wallColors: extra.wallColors,
      glow: i === prof.length - 2 && extra.glow,
    }));
  }
  return out;
}

// Stâlp pătrat (truss, picior de umbrelă, catarg).
const post = (x, y, s, z0, z1, color = 'truss', extra = {}) => part(rect(x - s / 2, y - s / 2, s, s), z0, z1, color, extra);

// Umbrelă de terasă dungată: picior + con cu 8 fețe în două culori.
const STRIPES = (a, b, n = 6) => Array.from({ length: n }, (_, i) => (i % 2 ? b : a));
const umbrella = (x, y, r, zBase, colors = ['pink', 'white']) => [
  post(x, y, 1.6, zBase, zBase + 11, 'truss'),
  ...cone(x, y, r, 6, zBase + 10, zBase + 15, colors[0], { wallColors: STRIPES(colors[0], colors[1]) }),
];

// Sistem local pentru clădiri rotite: u de-a lungul unghiului, v perpendicular (spre "față").
function frame(cx, cy, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const P = (u, v) => [cx + u * c - v * s, cy + u * s + v * c];
  return {
    P,
    // dreptunghi centrat în (u, v), lățime w pe u, adâncime d pe v
    R: (u, v, w, d) => {
      const [x, y] = P(u, v);
      return orientedRect(x, y, w, d, angle);
    },
    poly: (pts) => pts.map(([u, v]) => P(u, v)),
  };
}

// ---------- A — NIBIRU ARENA ----------
// Scena privește spre NORD (publicul e pe platoul y 916–1112). Pe harta oficială: corp roz,
// acoperiș triunghiular (fronton spre public), aripi LED în "V", turnuri de lumini la capete.
const ARENA_DECK = [[690, 1118], [850, 1118], [862, 1186], [678, 1186]];
const arenaStage = [
  // L0 — sol: podeaua scenei, buza LED, gardul de protecție din fața scenei
  ...on(0,
    part(ARENA_DECK, 0, 8, 'dark'),
    part(rect(692, 1115.5, 156, 2.5), 2, 6.5, 'led', { emissive: true }),
    part(rect(702, 1099, 136, 2), 0, 3.5, 'white'),
  ),
  // L1 — pe podea: backstage, ecranul principal (ramă + LED), coloane LED, 4 stâlpi truss, line-array
  ...on(1,
    part(rect(690, 1146, 160, 36), 8, 36, 'stagePink'),
    part(rect(714, 1141, 112, 5), 10, 46, 'dark'),
    part(rect(717, 1139.4, 106, 1.6), 13, 43, 'ledWhite', { emissive: true }),
    part(rect(700, 1142, 10, 3), 14, 40, 'ledViolet', { emissive: true }),
    part(rect(830, 1142, 10, 3), 14, 40, 'ledViolet', { emissive: true }),
    post(697, 1123, 6, 8, 64),
    post(843, 1123, 6, 8, 64),
    post(684, 1178, 6, 8, 64),
    post(856, 1178, 6, 8, 64),
  ),
  // L2–L4 — acoperișul: placă cu neon, două ape (coama N–S) și frontonul triunghiular LED
  // spre public — "piramida" roz de pe harta oficială.
  ...on(2, part(rect(676, 1108, 188, 80), 64, 67, 'magenta', { glow: true })),
  ...on(3,
    loft(
      rect(678, 1110, 184, 76),
      [[770, 1110], [770, 1110], [770, 1186], [770, 1186]],
      67,
      104,
      'stagePink',
      { wallColors: ['roofGable', null, 'roofGable', null] }
    ),
  ),
  ...on(4,
    loft(rect(680, 1108.4, 180, 1.6), [[770, 1108.4], [770, 1108.4], [770, 1110], [770, 1110]], 67, 103, 'led', { emissive: true }),
  ),
];

// Aripile LED: panouri înclinate în "V" pe schele, cu turn de lumini la capăt.
function arenaWing(cx, angle, towerX) {
  const f = frame(cx, 1150, angle);
  return [
    ...on(0,
      part(f.R(0, 2, 84, 12), 0, 10, 'dark'),
      post(towerX, 1112, 6, 0, 70),
    ),
    // panoul LED e emisiv pe toate fețele: se citește și din spate / din lateral
    ...on(1,
      part(f.R(0, 0.5, 84, 3), 10, 36, 'ledViolet', { emissive: true }),
      part(rect(towerX - 6, 1106, 12, 12), 70, 74, 'lamp', { emissive: true }),
    ),
  ];
}

// ---------- B — CENTRAL STAGE ----------
// Rotită NV–SE, privește spre SV (peluza din fața ei). Ecran CYAN (o deosebește de Arena),
// acoperiș plat magenta cu truss negru, arcadă truss roz în față care coboară până la sol.
const B_ANGLE = Math.atan2(483 - 378, 1303 - 1165);
const B = frame(1234, 431, B_ANGLE); // v > 0 = spre public (sud-vest)
const THRUST = B.poly(Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * Math.PI) * 30, 19 + Math.sin((i / 6) * Math.PI) * 22]));
const centralStage = [
  ...on(0,
    part(B.R(0, 0, 176, 38), 0, 10, 'dark'),
    part(THRUST, 0, 8, 'stagePink'),
    part(B.R(-100, 23, 6, 6), 0, 62, 'trussPink'),
    part(B.R(100, 23, 6, 6), 0, 62, 'trussPink'),
    part(B.R(-74, 33, 11, 9), 0, 14, 'dark'),
    part(B.R(74, 33, 11, 9), 0, 14, 'dark'),
  ),
  ...on(1,
    part(B.R(0, -11, 150, 15), 10, 32, 'stagePink'),
    part(B.R(0, -2.5, 106, 4), 12, 46, 'dark'),
    part(B.R(0, -0.2, 100, 1.6), 14, 44, 'ledCyan', { emissive: true }),
    part(B.R(-64, -2, 10, 2.5), 14, 40, 'led', { emissive: true }),
    part(B.R(64, -2, 10, 2.5), 14, 40, 'led', { emissive: true }),
    part(B.R(-84, 15, 6, 6), 10, 60, 'truss'),
    part(B.R(84, 15, 6, 6), 10, 60, 'truss'),
    part(B.R(-84, -15, 6, 6), 10, 60, 'truss'),
    part(B.R(84, -15, 6, 6), 10, 60, 'truss'),
  ),
  ...on(2,
    part(B.R(0, -1, 186, 44), 60, 63, 'magenta', { glow: true }),
    part(B.R(0, 23, 206, 5), 56, 62, 'trussPink'),
  ),
  ...on(3, part(B.R(0, -9, 150, 5), 63, 66, 'trussDark')),
];

// ---------- E — HYPE PLAY ----------
const BUS = frame(1086, 1010, -8 * DEG + Math.PI / 2); // u = lungimea autobuzului (spre sud)
const hypeMain = [
  ...on(0,
    part(rect(958, 1040, 94, 46), 0, 12, 'dark', { glow: true }),
    part(rect(970, 1086, 70, 2.5), 3, 10, 'led', { emissive: true }),
    // tabla de șah din fața sălii ("checker wave" de pe hartă): 2 × 4 dale alternante
    ...[0, 1, 2, 3].flatMap((c) => [
      part(rect(952 + c * 26, 1096, 26, 15), 0, 1.5, c % 2 ? 'pink' : 'dark'),
      part(rect(952 + c * 26, 1111, 26, 15), 0, 1.5, c % 2 ? 'dark' : 'pink'),
    ]),
  ),
  // L1 — pe acoperiș: dungi și panoul LED dublu (lime, identitatea Hype)
  ...on(1,
    part(rect(964, 1046, 82, 6), 12, 13, 'pink'),
    part(rect(964, 1078, 82, 4), 12, 13, 'lilac'),
    part(rect(975, 1058, 60, 6), 12, 36, 'dark'),
    part(rect(978, 1056.4, 54, 1.6), 15, 33, 'ledLime', { emissive: true }),
    part(rect(978, 1064, 54, 1.6), 15, 33, 'ledLime', { emissive: true }),
  ),
];

// ---------- F — PARC DE DISTRACȚII ----------
const COASTER = frame(318, 380, -32 * DEG);

// ---------- Acces Rapid ----------
function gate(f, span) {
  // stâlpi albi conici cu bandă LED, grindă neon, firmă caldă dedesubt, steaguri
  const pylon = (u) =>
    loft(f.R(u, 0, 10, 10), f.R(u, 0, 7, 7), 0, 30, 'white');
  return [
    ...on(0, pylon(-span), pylon(span)),
    ...on(1,
      part(f.R(-span, 4, 6, 1.4), 4, 24, 'led', { emissive: true }),
      part(f.R(span, 4, 6, 1.4), 4, 24, 'led', { emissive: true }),
      part(f.R(0, 0, span * 2 + 16, 8), 28, 34, 'magenta', { glow: true }),
      part(f.R(0, 4.4, span * 1.3, 1.4), 23, 28, 'sign', { emissive: true }),
    ),
  ];
}

export const MODELS = {
  // A — NIBIRU Arena
  'arena-stage': arenaStage,
  'arena-wing-w': arenaWing(640, 12 * DEG, 612),
  'arena-wing-e': arenaWing(900, -12 * DEG, 928),
  // Regia (FOH): cort cu acoperiș în patru ape și bandă LED spre scenă
  'arena-foh': [
    ...on(0, part(rect(757, 1005, 24, 18), 0, 9, 'dark'), part(rect(759, 1023, 20, 1.4), 3, 6.5, 'led', { emissive: true })),
    ...on(1, hipRoof(754, 1002, 30, 24, 9, 15, 'lilac', { hip: 0.3 })),
  ],
  // VIP-uri: podea roz, bar, umbrele dungate
  'arena-vip-w': [
    ...on(0, part(rect(622, 1016, 44, 54), 0, 5, 'pink')),
    ...on(1, part(rect(626, 1020, 36, 7), 5, 11, 'dark'), umbrella(634, 1048, 10, 5), umbrella(654, 1036, 10, 5, ['magenta', 'white'])),
  ],
  'arena-vip-e': [
    ...on(0, part(rect(860, 1010, 42, 54), 0, 5, 'pink')),
    ...on(1, part(rect(864, 1014, 34, 7), 5, 11, 'dark'), umbrella(872, 1042, 10, 5, ['magenta', 'white']), umbrella(890, 1030, 10, 5)),
  ],

  // B — Central Stage + turnul de lumini (zăbrele conice, platformă, proiector)
  'central-stage': centralStage,
  'central-stage-tower': [
    ...loft(orientedRect(1112, 404, 16, 16, 38 * DEG), orientedRect(1112, 404, 7, 7, 38 * DEG), 0, 46, 'truss'),
    part(orientedRect(1112, 404, 14, 14, 38 * DEG), 46, 49, 'trussDark'),
    part(orientedRect(1112, 404, 7, 7, 38 * DEG), 49, 53, 'lamp', { emissive: true }),
  ],

  // C — Berăria NIBIRU: hală din lemn cu acoperiș roșu în patru ape, firme calde,
  // grădină de bere cu mese lungi și umbrele dungate spre sud
  berarie: [
    ...on(0,
      part(rect(174, 442, 96, 42), 0, 13, 'timber'),
      part(rect(171.5, 452, 2.5, 22), 4, 10, 'sign', { emissive: true }),
      part(rect(198, 484, 48, 2.5), 5, 11, 'sign', { emissive: true }),
      ...[0, 1, 2].map((i) => part(rect(183 + i * 30, 502, 24, 6), 0, 3, 'timber')),
    ),
    ...on(1, part(rect(168, 436, 108, 54), 13, 15, 'roofDark'), ...[0, 1, 2].map((i) => umbrella(195 + i * 30, 505, 11, 0, i === 1 ? ['white', 'pink'] : ['pink', 'white']))),
    ...on(2, hipRoof(169, 437, 106, 52, 15, 31, 'roofRed', { hip: 0.2 })),
  ],
  'berarie-bar': [
    ...on(0, part(rect(207, 532, 56, 18), 0, 7, 'timber')),
    ...on(1, part(rect(204, 529, 62, 24), 7, 8.5, 'white')),
    ...on(2, hipRoof(205, 530, 60, 22, 8.5, 14, 'pink', { hip: 0.15, wallColors: ['magenta', 'white', 'magenta', 'white'] })),
  ],

  // D — The Fool: semicerc cu acoperiș de cort dungat (jumătate de con)
  'the-fool': (() => {
    const base = regularPolygon(988, 878, 46, 14, Math.PI).slice(0, 8);
    const apex = base.map(() => [988, 874]);
    return [
      part(base, 0, 6, 'pink'),
      ...loft(base, apex, 6, 22, 'pink', { wallColors: ['pink', 'white', 'pink', 'white', 'pink', 'white', 'pink', 'lilac'] }),
    ];
  })(),

  // I — Space Theatre: tambur cu inel LED cyan și cupolă netedă cu vârf luminos
  'space-theatre': [
    part(regularPolygon(952, 712, 25, 10, Math.PI / 10), 0, 9, 'blue'),
    part(regularPolygon(952, 712, 25.8, 10, Math.PI / 10), 9, 10.5, 'ledCyan', { emissive: true }),
    ...dome(952, 712, 25, 10, 10.5, 15, 'blue', { capColor: 'white', glow: true }),
  ],

  // Lidl: pereți deschiși, vitrină luminată, bordură albastră, logo pe acoperiș
  lidl: [
    ...on(0, part(rect(1274, 524, 88, 68), 0, 13, 'lidlWall'), part(rect(1271.5, 534, 2.5, 46), 0, 9, 'glassLit', { emissive: true })),
    ...on(1, part(rect(1270, 520, 96, 76), 13, 17, 'lidlBlue')),
    ...on(2, part(rect(1275, 525, 86, 66), 17, 17.6, 'roofGrey')),
    ...on(3, part(rect(1304, 544, 28, 28), 17.6, 18.6, 'lidlBlue')),
    ...on(4, part(regularPolygon(1318, 558, 11.5, 10), 18.6, 19.2, 'lidlYellow')),
  ],

  // E — Hype Play
  'hype-main': hypeMain,
  // cupola geodezică: fețe alternante magenta/roz
  'hype-dome': [
    part(regularPolygon(962, 936, 20, 8, Math.PI / 8), 0, 4, 'magenta'),
    ...dome(962, 936, 20, 8, 4, 15, 'pink', { wallColors: STRIPES('pink', 'magenta', 8), glow: true }),
  ],
  // autobuzul roz cu buline galbene
  'hype-bus': [
    ...on(0, part(BUS.R(0, 0, 90, 22), 0, 3, 'dark')),
    ...on(1, part(BUS.R(0, 0, 96, 26), 3, 13, 'pink'), part(BUS.R(0, 13.6, 80, 1.4), 7, 11, 'glassLit', { emissive: true })),
    ...on(2, ...[-28, 0, 28].map((u) => part(regularPolygon(...BUS.P(u, 0), 5, 6), 13, 14, 'awningYellow'))),
  ],
  // tribună în trepte (dungi roz/lila) + cub "șah"
  'hype-stand': [
    ...on(0,
      part(rect(944, 1006, 56, 8), 0, 4, 'pink'),
      part(rect(944, 998, 56, 8), 0, 8, 'lilac'),
      part(rect(944, 990, 56, 8), 0, 12, 'pink'),
      // cub "șah": 4 coloane alternante (fără piese suprapuse → corect la orice rotație)
      part(rect(1004, 992, 10, 10), 0, 11, 'pink'),
      part(rect(1014, 992, 10, 10), 0, 11, 'dark'),
      part(rect(1004, 1002, 10, 10), 0, 11, 'dark'),
      part(rect(1014, 1002, 10, 10), 0, 11, 'pink'),
    ),
  ],
  'hype-south': [part(rect(950, 1140, 70, 34), 0, 7, 'pink'), part(rect(954, 1144, 62, 26), 7, 8, 'lilac')],

  // F — Parc de distracții
  // tobogan/"Booster" dungat, în pantă, pe două picioare
  'fun-coaster': [
    ...on(0, part(COASTER.R(-14, 0, 5, 5), 0, 9, 'truss'), part(COASTER.R(14, 0, 5, 5), 0, 15, 'truss')),
    ...on(1, ...[-28, -14, 0, 14, 28].map((u, i) => part(COASTER.R(u, 0, 14, 16), 6 + i * 3, 15 + i * 3, i % 2 ? 'purple' : 'magenta', { glow: i === 4 }))),
  ],
  // carusel cu acoperiș conic dungat + pavilionul mașinuțelor (copertină pe 4 stâlpi)
  // (un singur strat: piesele cu același centru se desenează în ordinea listei, iar
  // caruselul și pavilionul se sortează între ele după adâncime)
  'fun-ride': on(0,
    part(regularPolygon(440, 330, 21, 10), 0, 3, 'lilac'),
    part(regularPolygon(440, 330, 4, 6), 3, 12, 'white'),
    cone(440, 330, 23, 10, 12, 21, 'pink', { wallColors: STRIPES('pink', 'white', 10) }, 1.5),
    part(regularPolygon(440, 330, 1.6, 6), 21, 25, 'lamp', { emissive: true }),
    post(343, 297, 3, 1, 16),
    post(407, 297, 3, 1, 16),
    post(343, 319, 3, 1, 16),
    post(407, 319, 3, 1, 16),
    part(rect(338, 292, 74, 32), 16, 18, 'lilac', { glow: true }),
  ),
  // turnul de cădere liberă: coloană, inelul cu scaune, capac, proiector
  'fun-tower': [
    ...loft(rect(474, 296, 14, 14), rect(475.5, 297.5, 11, 11), 0, 34, 'truss'),
    part(rect(468, 290, 26, 26), 34, 40, 'magenta', { glow: true }),
    ...loft(rect(475.5, 297.5, 11, 11), rect(477, 299, 8, 8), 40, 82, 'truss'),
    part(rect(472, 294, 18, 18), 82, 86, 'magenta'),
    part(rect(479, 301, 4, 4), 86, 92, 'lamp', { emissive: true }),
  ],
  // casa de bilete / arcade: acoperiș dungat, firmă pe fațada vestică
  'fun-kiosk': [
    ...on(0, part(rect(430, 382, 70, 32), 0, 9, 'pink'), part(rect(427.5, 388, 2.5, 20), 3, 8, 'sign', { emissive: true })),
    ...on(1, part(rect(426, 378, 78, 40), 9, 10.5, 'white')),
    ...on(2, hipRoof(427, 379, 76, 38, 10.5, 18, 'magenta', { hip: 0.18, wallColors: ['magenta', 'white', 'magenta', 'white'] })),
  ],

  // Pavilionul SV ("Wave Swinger" de pe hartă): cort rotund mare, dungat, cu felinar în vârf
  'pavilion-sw': [
    part(regularPolygon(225, 1130, 50, 10, Math.PI / 10), 0, 8, 'pink'),
    ...cone(225, 1130, 55, 10, 8, 30, 'pink', { wallColors: STRIPES('pink', 'white', 10), glow: true }, 2),
    part(regularPolygon(225, 1130, 2, 6), 30, 36, 'lamp', { emissive: true }),
  ],

  // Prim ajutor: cruce roșie pe acoperiș alb (crucea = 2 dreptunghiuri convexe)
  hospital: [
    part(rect(80, 586, 86, 104), 0, 14, 'purple'),
    part(rect(92, 604, 62, 68), 14, 14.6, 'white'),
    part(rect(115, 612, 16, 52), 14.6, 15.2, 'aidRed'),
    part(rect(97, 630, 52, 16), 14.6, 15.2, 'aidRed'),
  ],

  // Acces Rapid: portal cu stâlpi albi, benzi LED, grindă neon, firmă
  'gate-nw': gate(frame(195, 337, Math.PI / 2), 30),
  'gate-se': gate(frame(1238, 1176, 30 * DEG + Math.PI / 2), 30),

  // Gara Costinești: tencuială crem, acoperiș roșu în patru ape, turn cu ceas, copertină pe peron
  station: [
    ...on(0, part(rect(-214, 1270, 116, 48), 0, 12, 'stationWall'), part(rect(-208, 1318, 104, 1.5), 4, 9, 'glassLit', { emissive: true })),
    ...on(1, part(rect(-220, 1264, 128, 60), 12, 13.5, 'roofDark')),
    ...on(2, hipRoof(-219, 1265, 126, 58, 13.5, 25, 'roofRed', { hip: 0.18 })),
    ...on(3, part(rect(-166, 1281, 18, 18), 21, 36, 'stationWall'), part(rect(-167.6, 1285, 1.6, 10), 27, 33, 'sign', { emissive: true })),
    ...on(4, part(rect(-169, 1278, 24, 24), 36, 38, 'roofDark')),
    ...on(5, loft(rect(-168, 1279, 22, 22), [[-157, 1290], [-157, 1290], [-157, 1290], [-157, 1290]], 38, 50, 'roofRed')),
    // peronul: stâlpi + copertină în două ape (coama N–S)
    ...on(0, ...[0, 1, 2, 3].map((i) => post(-29.5, 1197.5 + i * 56, 3, 0, 12, 'dark'))),
    ...on(0, hipRoof(-37, 1188, 18, 186, 12, 16, 'canopy', { hip: 0 })),
  ],
};

// Roata panoramică (H): disc vertical cu spițe și gondole, mereu orientat spre cameră.
export const WHEELS = [
  { id: 'ferris', x: 370, y: 669, r: 40, hub: 48, color: '#FF5FB4', gondolas: ['#ADE2FF', '#FFE48A', '#C9B8FF', '#7CE0A3'] },
];

// Fascicule de lumină (doar în 3D, billboard): { x, y, z, lean (rad, față de verticală pe ecran),
// len (u), w (semi-lățimea la vârf), color (cheie roofs), alpha }. Statice — nu se animă
// (imaginea 3D se regenerează doar la rotație), deci costă ~1 drawPath fiecare.
export const BEAMS = [
  // Arena: din marginea acoperișului și din turnurile laterale, în evantai
  { x: 700, y: 1110, z: 64, lean: -0.32, len: 120, w: 10, color: 'beamPink', alpha: 0.45 },
  { x: 745, y: 1110, z: 64, lean: -0.1, len: 135, w: 9, color: 'beamCyan', alpha: 0.4 },
  { x: 795, y: 1110, z: 64, lean: 0.1, len: 135, w: 9, color: 'beamCyan', alpha: 0.4 },
  { x: 840, y: 1110, z: 64, lean: 0.32, len: 120, w: 10, color: 'beamPink', alpha: 0.45 },
  { x: 612, y: 1112, z: 72, lean: -0.18, len: 110, w: 8, color: 'beamPink', alpha: 0.35 },
  { x: 928, y: 1112, z: 72, lean: 0.18, len: 110, w: 8, color: 'beamPink', alpha: 0.35 },
  // Central Stage: din arcada roz
  ...[
    [-60, -0.24, 'beamCyan'],
    [0, 0, 'beamPink'],
    [60, 0.24, 'beamCyan'],
  ].map(([u, lean, color]) => {
    const [x, y] = B.P(u, 23);
    return { x, y, z: 60, lean, len: 115, w: 8, color, alpha: 0.4 };
  }),
];
