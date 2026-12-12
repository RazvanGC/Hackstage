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
// pentru selecția la tap. MODELS e indexat după id-ul clădirii OFICIALE (nib-xxx).
//
// POZIȚIONARE PE HARTA OFICIALĂ: scenele (Arena, Central Stage) și Lidl au fost desenate
// inițial pe harta veche; `place()` le mută cu o transformare de cadru (frameMap din
// shapes.js: translație + rotație + scalare pe axe) EXACT pe amprenta oficială, iar
// înălțimile se scalează cu `sz`. Restul obiectivelor (porți, The Fool, Space Theater,
// turnurile Lidl, cortul medical, Scena 01, Hype Play) se construiesc direct din
// dreptunghiul orientat al amprentei oficiale (obb).
//
// ENGINE_LOFT: true dacă engine/extrusion.js știe `top` (fețe înclinate). Pe false,
// acoperișurile se aproximează din 3 trepte (arată ca înainte, merge pe motorul vechi).
import { OFFICIAL_BUILDINGS, OFFICIAL_DOMES } from './official/venue';
import { EDGES, NODES } from './walkGraph';
import { DEG, frameMap, obb, orientedRect, rect, regularPolygon } from './shapes';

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

// ---------- A — NIBIRU ARENA (desenată în cadrul vechi, mutată cu place()) ----------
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

// ---------- B — CENTRAL STAGE (desenată în cadrul vechi, mutată cu place()) ----------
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

// ---------- Porți de acces ----------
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

// ---------- plasarea pe harta oficială ----------

const OB = Object.fromEntries(OFFICIAL_BUILDINGS.map((b) => [b.id, b]));
const OBB = (id) => obb(OB[id].poly);
const bySlug = (slug) => OFFICIAL_BUILDINGS.find((b) => b.slug === slug);

// Mută piesele unui model desenat pe harta veche: amprente prin `map`, înălțimi × sz.
function place(parts, map, sz) {
  return parts.map((p) => ({
    ...p,
    poly: map.poly(p.poly),
    ...(p.top ? { top: map.poly(p.top) } : {}),
    z0: p.z0 * sz,
    z1: p.z1 * sz,
  }));
}
const placeBeam = (m, map, sz) => {
  const [x, y] = map.pt([m.x, m.y]);
  return { ...m, x, y, z: m.z * sz, len: m.len * sz, w: m.w * map.su };
};
// Piesă suplimentară (fără clădire oficială): amprenta = învelitoarea pieselor de la sol.
function hull(points) {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
const EXTRA = [];
function extra(id, parts, color = 'dark', extraProps = {}) {
  EXTRA.push({ id, poly: hull(parts.flatMap((p) => p.poly)), h: Math.max(...parts.map((p) => p.z1)), color, parts, ...extraProps });
  return parts;
}

// A — NIBIRU Arena: Scena 02 (nib-189, 126 × 42 u, privește spre nord).
const ARENA_ID = 'nib-189';
const ARENA = frameMap({ x: 770, y: 1148, angle: 0 }, { x: OBB(ARENA_ID).x, y: OBB(ARENA_ID).y, angle: 0 }, 126 / 188, 41.6 / 80);
const ARENA_Z = 0.55;

// B — Central Stage (nib-350, 90 × 38 u, rotită 35°, publicul la sud-vest).
const CS_ID = 'nib-350';
const CS_TO = OBB(CS_ID);
const CS = frameMap({ x: 1234, y: 431, angle: B_ANGLE }, { x: CS_TO.x, y: CS_TO.y, angle: CS_TO.angle }, CS_TO.L / 176, 0.8);
const CS_Z = 0.6;

// Lidl (nib-053, 76 × 55 u).
const LIDL_ID = 'nib-053';
const LIDL = frameMap({ x: 1318, y: 558, angle: 0 }, { x: OBB(LIDL_ID).x, y: OBB(LIDL_ID).y, angle: 0 }, OBB(LIDL_ID).L / 96, OBB(LIDL_ID).W / 76);
const LIDL_Z = 0.85;

// Cadrul local al unei amprente oficiale (u pe latura lungă, v perpendicular).
const frameOfficial = (id) => {
  const o = OBB(id);
  return { o, f: frame(o.x, o.y, o.angle) };
};

// Scenă mică (Scena 01 din grădina de bere): podea, perete LED, acoperiș neon. Publicul la nord (−v).
function miniStage(id) {
  const { o, f } = frameOfficial(id);
  const back = o.W / 2 - 1.5;
  return [
    ...on(0, part(f.R(0, 0, o.L, o.W), 0, 3, 'dark')),
    ...on(1,
      part(f.R(0, back, o.L, 3), 3, 15, 'stagePink'),
      part(f.R(0, back - 2, o.L * 0.72, 0.8), 4.5, 13, 'ledWhite', { emissive: true }),
      post(...f.P(-o.L / 2 + 1, -o.W / 2 + 1), 1.4, 3, 15),
      post(...f.P(o.L / 2 - 1, -o.W / 2 + 1), 1.4, 3, 15),
    ),
    ...on(2, part(f.R(0, 0, o.L + 2, o.W + 2), 15, 16.5, 'magenta', { glow: true })),
  ];
}

// Pavilion cu acoperiș în patru ape pe amprenta oficială (cort The Fool, cort medical…).
function pavilion(id, zWall, zRidge, wall, roof, extraRoof = {}) {
  const { o, f } = frameOfficial(id);
  const r = Math.max(0, o.L / 2 - o.W * 0.45);
  const poly = f.R(0, 0, o.L, o.W);
  const top = [f.P(-r, 0), f.P(r, 0), f.P(r, 0), f.P(-r, 0)];
  return [
    ...on(0, part(f.R(0, 0, o.L - 2, o.W - 2), 0, zWall, wall)),
    ...on(1, loft(poly, top, zWall, zRidge, roof, extraRoof)),
  ];
}

// Turnurile Lidl (tiroliana): stâlp de zăbrele conic, platformă albastră, capac galben, proiector.
function lidlTower(id) {
  const { o, f } = frameOfficial(id);
  const s = Math.min(o.L, o.W);
  return [
    ...loft(f.R(0, 0, s * 0.8, s * 0.8), f.R(0, 0, s * 0.42, s * 0.42), 0, 36, 'truss'),
    part(f.R(0, 0, s * 0.95, s * 0.95), 36, 39, 'lidlBlue', { glow: true }),
    part(f.R(0, 0, s * 0.5, s * 0.5), 39, 40.2, 'lidlYellow'),
    part(f.R(0, 0, 3, 3), 40.2, 44, 'lamp', { emissive: true }),
  ];
}

// Hype Play (zona nib-002): sala cu LED lime, cupola geodezică, autobuzul roz, tribuna.
// Pozițiile lasă libere aleile hypeN → hypeC → south2 din graful pietonal.
const HB = frame(886, 624, 84 * DEG); // autobuzul, aliniat cu latura estică a zonei
const hypeHall = [
  ...on(0,
    part(rect(800, 662, 50, 34), 0, 12, 'dark', { glow: true }),
    part(rect(808, 660, 34, 2), 3, 10, 'led', { emissive: true }),
  ),
  ...on(1,
    part(rect(804, 666, 42, 4), 12, 13, 'pink'),
    part(rect(808, 676, 34, 5), 12, 32, 'dark'),
    part(rect(810, 674.6, 30, 1.4), 15, 29, 'ledLime', { emissive: true }),
  ),
];
const hypeDome = [
  part(regularPolygon(822, 585, 15, 8, Math.PI / 8), 0, 3, 'magenta'),
  ...dome(822, 585, 15, 8, 3, 12, 'pink', { wallColors: STRIPES('pink', 'magenta', 8), glow: true }),
];
const hypeBus = [
  ...on(0, part(HB.R(0, 0, 64, 16), 0, 3, 'dark')),
  ...on(1, part(HB.R(0, 0, 68, 18), 3, 11, 'pink'), part(HB.R(0, -9.6, 56, 1.2), 6, 9.5, 'glassLit', { emissive: true })),
  ...on(2, ...[-20, 0, 20].map((u) => part(regularPolygon(...HB.P(u, 0), 4, 6), 11, 12, 'awningYellow'))),
];
const hypeStand = [
  ...on(0,
    part(rect(800, 618, 40, 6), 0, 4, 'pink'),
    part(rect(800, 612, 40, 6), 0, 7, 'lilac'),
    part(rect(800, 606, 40, 6), 0, 10, 'pink'),
  ),
];

// Parc de distracții: Fly Tower (turn de cădere liberă) și Enterprise (carusel cu acoperiș conic).
const FLY = bySlug('fly-tower');
const ENT = bySlug('enterprise');
const flyTower = (() => {
  const o = obb(FLY.poly);
  const T = frameMap({ x: 481, y: 303, angle: 0 }, { x: o.x, y: o.y, angle: 0 }, 1);
  return place([
    ...loft(rect(474, 296, 14, 14), rect(475.5, 297.5, 11, 11), 0, 34, 'truss'),
    part(rect(468, 290, 26, 26), 34, 40, 'magenta', { glow: true }),
    ...loft(rect(475.5, 297.5, 11, 11), rect(477, 299, 8, 8), 40, 82, 'truss'),
    part(rect(472, 294, 18, 18), 82, 86, 'magenta'),
    part(rect(479, 301, 4, 4), 86, 92, 'lamp', { emissive: true }),
  ], T, 0.8);
})();
const enterprise = (() => {
  const o = obb(ENT.poly);
  const r = o.L / 2 - 1;
  return on(0,
    part(regularPolygon(o.x, o.y, r, 12), 0, 3, 'lilac'),
    part(regularPolygon(o.x, o.y, 3, 6), 3, 12, 'white'),
    cone(o.x, o.y, r + 1, 12, 12, 21, 'pink', { wallColors: STRIPES('pink', 'white', 12) }, 1.5),
    part(regularPolygon(o.x, o.y, 1.4, 6), 21, 25, 'lamp', { emissive: true }),
  );
})();

// Grădina de bere: umbrele dungate în spațiile libere din perimetrul oficial (nib-162).
const beerUmbrellas = (() => {
  const garden = OB['nib-162'].poly;
  const solids = OFFICIAL_BUILDINGS.filter((b) => b.kind !== 'area');
  const inside = (x, y, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const free = (x, y) =>
    inside(x, y, garden) &&
    !solids.some((b) => [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].some(([dx, dy]) => inside(x + dx, y + dy, b.poly)));
  // nu punem umbrele peste aleile din graful pietonal (rutele trec printre ele)
  const segDist = (x, y, [ax, ay], [bx, by]) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + dx * t - x, ay + dy * t - y);
  };
  const clearOfPaths = (x, y) => EDGES.every(([a, b]) => segDist(x, y, NODES[a], NODES[b]) > 11);
  const out = [];
  for (let y = 170; y <= 246; y += 19) for (let x = 150; x <= 216; x += 19) if (free(x, y) && clearOfPaths(x, y)) out.push([x, y]);
  return out.slice(0, 14);
})();
beerUmbrellas.forEach(([x, y], i) => extra(`beer-umbrella-${i}`, umbrella(x, y, 6.5, 0, i % 3 ? ['pink', 'white'] : ['white', 'magenta']), 'pink'));

// Piese suplimentare ale scenelor (aripi LED, regie, turn de lumini), Hype Play, cupole, stație.
extra('arena-wing-w', place(arenaWing(640, 12 * DEG, 612), ARENA, ARENA_Z));
extra('arena-wing-e', place(arenaWing(900, -12 * DEG, 928), ARENA, ARENA_Z));
// Regia (FOH): în spatele publicului, în stânga axei, ca aleile din arenă să rămână libere
extra('arena-foh', place([
  ...on(0, part(rect(718, 924, 24, 18), 0, 9, 'dark'), part(rect(720, 942, 20, 1.4), 3, 6.5, 'led', { emissive: true })),
  ...on(1, hipRoof(715, 921, 30, 24, 9, 15, 'lilac', { hip: 0.3 })),
], ARENA, ARENA_Z));
extra('central-stage-tower', place([
  ...loft(orientedRect(1112, 404, 16, 16, 38 * DEG), orientedRect(1112, 404, 7, 7, 38 * DEG), 0, 46, 'truss'),
  part(orientedRect(1112, 404, 14, 14, 38 * DEG), 46, 49, 'trussDark'),
  part(orientedRect(1112, 404, 7, 7, 38 * DEG), 49, 53, 'lamp', { emissive: true }),
], CS, CS_Z));
extra('hype-main', hypeHall, 'dark', { poiId: 'hype-play' });
extra('hype-dome', hypeDome, 'pink', { poiId: 'hype-play' });
extra('hype-bus', hypeBus, 'pink', { poiId: 'hype-play' });
extra('hype-stand', hypeStand, 'lilac', { poiId: 'hype-play' });
OFFICIAL_DOMES.forEach((d, i) =>
  extra(`dome-${i + 1}`, [
    part(regularPolygon(d.x, d.y, 9, 8, Math.PI / 8), 0, 2.5, 'magenta'),
    ...dome(d.x, d.y, 9, 8, 2.5, 10, 'pink', { wallColors: STRIPES('pink', 'magenta', 8), glow: true }),
  ], 'pink')
);
extra('bus-canopy-1', [part(orientedRect(-215, -160, 80, 12, 0), 0, 8, 'lilac')], 'lilac');
extra('bus-canopy-2', [part(orientedRect(-215, -120, 80, 12, 0), 0, 8, 'lilac')], 'lilac');

// Amprentele pieselor suplimentare, pentru geometry.js (umbre, tap). Modelul e chiar `parts`.
export const EXTRA_PIECES = EXTRA.map(({ parts, ...b }) => b);


export const MODELS = {
  // A — NIBIRU Arena (Scena 02)
  [ARENA_ID]: place(arenaStage, ARENA, ARENA_Z),
  // B — Central Stage
  [CS_ID]: place(centralStage, CS, CS_Z),
  // C — Scena 01 din grădina de bere
  'nib-195': miniStage('nib-195'),
  // D — The Fool: cort cu acoperiș dungat în patru ape
  'nib-075': pavilion('nib-075', 6, 18, 'pink', 'pink', { wallColors: ['pink', 'white', 'pink', 'white'], glow: true }),
  // I — Space Theater: sală lungă albastră, bandă LED cyan, cupolă de planetariu pe acoperiș
  'nib-405': (() => {
    const { o, f } = frameOfficial('nib-405');
    return [
      ...on(0, part(f.R(0, 0, o.L, o.W), 0, 13.5, 'blue')),
      ...on(1, part(f.R(0, 0, o.L + 1, o.W + 1), 13.5, 15, 'ledCyan', { emissive: true })),
      ...on(2, part(f.R(0, 0, o.L, o.W), 15, 16.6, 'dark')),
      ...on(3, ...dome(o.x, o.y, o.W * 0.42, 10, 16.6, 8, 'blue', { capColor: 'white', glow: true })),
    ];
  })(),
  // Lidl: magazinul (desenul vechi, mutat pe amprenta oficială)
  [LIDL_ID]: place([
    ...on(0, part(rect(1274, 524, 88, 68), 0, 13, 'lidlWall'), part(rect(1271.5, 534, 2.5, 46), 0, 9, 'glassLit', { emissive: true })),
    ...on(1, part(rect(1270, 520, 96, 76), 13, 17, 'lidlBlue')),
    ...on(2, part(rect(1275, 525, 86, 66), 17, 17.6, 'roofGrey')),
    ...on(3, part(rect(1304, 544, 28, 28), 17.6, 18.6, 'lidlBlue')),
    ...on(4, part(regularPolygon(1318, 558, 11.5, 10), 18.6, 19.2, 'lidlYellow')),
  ], LIDL, LIDL_Z),
  // Turnurile Lidl (capetele tirolianei)
  'nib-003': lidlTower('nib-003'),
  'nib-005': lidlTower('nib-005'),
  // Cortul medical: alb, cu cruce roșie pe acoperișul plat
  'nib-095': (() => {
    const { o, f } = frameOfficial('nib-095');
    return [
      ...on(0, part(f.R(0, 0, o.L, o.W), 0, 11, 'white')),
      ...on(1, part(f.R(0, 0, o.W * 0.62, o.W * 0.2), 11, 11.6, 'aidRed'), part(f.R(0, 0, o.W * 0.2, o.W * 0.62), 11, 11.6, 'aidRed')),
    ];
  })(),
  // Porțile de acces: portal cu stâlpi albi, benzi LED, grindă neon, firmă
  'nib-156': (() => {
    const { o, f } = frameOfficial('nib-156');
    return gate(f, o.L / 2 - 4);
  })(),
  'nib-008': (() => {
    const { o, f } = frameOfficial('nib-008');
    return gate(f, o.L / 2 - 4);
  })(),
  // Parc de distracții
  [FLY.id]: flyTower,
  [ENT.id]: enterprise,
  ...Object.fromEntries(EXTRA.map((b) => [b.id, b.parts])),
};

// Roata panoramică (nib-006): disc vertical cu spițe și gondole, mereu orientat spre cameră.
const WHEEL_AT = OBB('nib-006');
export const WHEELS = [
  { id: 'ferris', x: WHEEL_AT.x, y: WHEEL_AT.y, r: 34, hub: 40, color: '#FF5FB4', gondolas: ['#ADE2FF', '#FFE48A', '#C9B8FF', '#7CE0A3'] },
];

// Fascicule de lumină (doar în 3D, billboard): { x, y, z, lean (rad, față de verticală pe ecran),
// len (u), w (semi-lățimea la vârf), color (cheie roofs), alpha }. Statice — nu se animă
// (imaginea 3D se regenerează doar la rotație), deci costă ~1 drawPath fiecare.
export const BEAMS = [
  // Arena: din marginea acoperișului și din turnurile laterale, în evantai
  ...[
    { x: 700, y: 1110, z: 64, lean: -0.32, len: 120, w: 10, color: 'beamPink', alpha: 0.45 },
    { x: 745, y: 1110, z: 64, lean: -0.1, len: 135, w: 9, color: 'beamCyan', alpha: 0.4 },
    { x: 795, y: 1110, z: 64, lean: 0.1, len: 135, w: 9, color: 'beamCyan', alpha: 0.4 },
    { x: 840, y: 1110, z: 64, lean: 0.32, len: 120, w: 10, color: 'beamPink', alpha: 0.45 },
    { x: 612, y: 1112, z: 72, lean: -0.18, len: 110, w: 8, color: 'beamPink', alpha: 0.35 },
    { x: 928, y: 1112, z: 72, lean: 0.18, len: 110, w: 8, color: 'beamPink', alpha: 0.35 },
  ].map((m) => placeBeam(m, ARENA, ARENA_Z)),
  // Central Stage: din arcada roz
  ...[
    [-60, -0.24, 'beamCyan'],
    [0, 0, 'beamPink'],
    [60, 0.24, 'beamCyan'],
  ].map(([u, lean, color]) => {
    const [x, y] = B.P(u, 23);
    return placeBeam({ x, y, z: 60, lean, len: 115, w: 8, color, alpha: 0.4 }, CS, CS_Z);
  }),
];
