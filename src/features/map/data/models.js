// Modele 3D individuale pentru obiectivele importante (spec. 2.0 §2–3).
//
// O clădire din geometry.js poate avea un MODEL: o listă de piese extrudate,
// fiecare cu propria bază (z0) și propriul vârf (z1). Așa obținem copertine
// suspendate, turnuri, trepte de acoperiș, ecrane LED — obiectivele se
// recunosc după formă și culoare, nu doar după etichetă.
//
//   { poly, z0, z1, color, glow?, emissive? }
//     color    – cheie din engine/palette.js → roofs
//     glow     – contur neon discret pe acoperiș
//     emissive – suprafață luminoasă (ecran LED, firmă): pereții nu se umbresc
//
// Amprenta clădirii (poly/h din geometry.js) rămâne folosită pentru umbre și
// pentru selecția la tap. Pozițiile sunt aproximative (după harta oficială).
import { DEG, orientedRect, rect, regularPolygon } from './shapes';

const part = (poly, z0, z1, color, extra = {}) => ({ poly, z0, z1, color, ...extra });

// Direcția axei lungi a Central Stage (de la turnul NV la cel SE)
const B_ANGLE = Math.atan2(483 - 378, 1303 - 1165);

export const MODELS = {
  // A — NIBIRU Arena: podea, ecran LED în spate, turnuri de sunet, copertină mare cu neon
  'arena-stage': [
    part(rect(680, 1120, 180, 64), 0, 10, 'dark'),
    part(rect(700, 1170, 140, 10), 10, 46, 'led', { emissive: true }),
    part(rect(664, 1124, 20, 44), 0, 56, 'dark'),
    part(rect(856, 1124, 20, 44), 0, 56, 'dark'),
    part(rect(666, 1112, 16, 6), 22, 46, 'led', { emissive: true }),
    part(rect(858, 1112, 16, 6), 22, 46, 'led', { emissive: true }),
    // copertină arcuită (trepte), retrasă spre spate ca ecranul să rămână vizibil
    part(rect(660, 1140, 220, 48), 54, 57, 'magenta'),
    part(rect(670, 1148, 200, 38), 57, 60, 'magenta'),
    part(rect(690, 1156, 160, 26), 60, 63, 'pink', { glow: true }),
  ],
  'arena-wing-w': [part(rect(598, 1140, 82, 24), 0, 26, 'dark'), part(rect(600, 1140, 78, 4), 8, 24, 'led', { emissive: true })],
  'arena-wing-e': [part(rect(860, 1140, 82, 24), 0, 26, 'dark'), part(rect(862, 1140, 78, 4), 8, 24, 'led', { emissive: true })],
  'arena-foh': [part(rect(756, 1004, 26, 20), 0, 10, 'dark'), part(rect(752, 1000, 34, 28), 10, 13, 'lilac')],

  // B — Central Stage: podea, două turnuri truss, grindă de acoperiș cu neon, ecran LED
  'central-stage': [
    part([[1150, 378], [1180, 356], [1316, 466], [1290, 500]], 0, 12, 'dark'),
    part(orientedRect(1240, 417, 120, 7, B_ANGLE), 12, 42, 'led', { emissive: true }),
    part(orientedRect(1165, 378, 14, 14, B_ANGLE), 0, 56, 'truss'),
    part(orientedRect(1303, 483, 14, 14, B_ANGLE), 0, 56, 'truss'),
    part(orientedRect(1234, 430, 182, 30, B_ANGLE), 52, 58, 'magenta', { glow: true }),
  ],

  // C — Berăria NIBIRU: corp de cărămidă, acoperiș în trepte (efect de două ape), firmă, umbrele
  berarie: [
    part(rect(172, 440, 100, 46), 0, 14, 'brick'),
    part(rect(168, 436, 108, 54), 14, 17, 'roofRed'),
    part(rect(178, 446, 88, 34), 17, 21, 'roofRed'),
    part(rect(190, 457, 64, 12), 21, 24, 'roofDark'),
    part(rect(204, 486, 40, 3), 7, 13, 'sign', { emissive: true }),
    ...[0, 1, 2, 3].map((i) => part(regularPolygon(186 + i * 26, 514, 10, 8), 8, 9, i % 2 ? 'umbrella' : 'pink')),
  ],

  // I — Space Theatre: dom în trepte
  'space-theatre': [
    part(regularPolygon(952, 712, 25, 16), 0, 10, 'blue'),
    part(regularPolygon(952, 712, 22, 16), 10, 16, 'blue'),
    part(regularPolygon(952, 712, 17, 16), 16, 21, 'blue'),
    part(regularPolygon(952, 712, 10, 16), 21, 24, 'white', { glow: true }),
  ],

  // Lidl: albastru cu pătratul galben pe acoperiș
  lidl: [
    part(rect(1272, 522, 92, 72), 0, 16, 'lidlBlue'),
    part(rect(1278, 528, 80, 60), 16, 17, 'lidlBlue'),
    part(rect(1306, 546, 24, 24), 17, 18, 'lidlYellow'),
  ],

  // E — Hype Play: corp întunecat cu ramă neon
  'hype-main': [part(rect(958, 1040, 94, 46), 0, 16, 'dark', { glow: true }), part(rect(970, 1084, 70, 3), 4, 13, 'led', { emissive: true })],

  // F — Parc de distracții: turn de cădere liberă
  'fun-tower': [part(rect(474, 296, 14, 14), 0, 72, 'truss'), part(rect(470, 292, 22, 22), 30, 36, 'magenta', { glow: true })],

  // Acces Rapid: arcade cu grindă luminoasă
  'gate-nw': [
    part(rect(190, 300, 10, 10), 0, 28, 'sand'),
    part(rect(190, 360, 10, 10), 0, 28, 'sand'),
    part(rect(186, 296, 18, 78), 26, 32, 'magenta', { glow: true }),
  ],
  'gate-se': [
    part(orientedRect(1223, 1202, 10, 10, 30 * DEG), 0, 28, 'sand'),
    part(orientedRect(1253, 1150, 10, 10, 30 * DEG), 0, 28, 'sand'),
    part(orientedRect(1238, 1176, 18, 80, 30 * DEG), 26, 32, 'magenta', { glow: true }),
  ],

  // Gara Costinești: clădire cu acoperiș roșu, turn cu ceas, copertină pe peron
  station: [
    part(rect(-216, 1268, 120, 52), 0, 12, 'sand'),
    part(rect(-220, 1264, 128, 60), 12, 15, 'roofRed'),
    part(rect(-206, 1276, 100, 36), 15, 19, 'roofRed'),
    part(rect(-166, 1281, 18, 18), 0, 32, 'sand'),
    part(rect(-169, 1278, 24, 24), 32, 36, 'roofDark'),
    ...[0, 1, 2, 3].map((i) => part(rect(-31, 1196 + i * 56, 3, 3), 0, 12, 'dark')),
    part(rect(-36, 1188, 16, 186), 12, 14, 'canopy'),
  ],
};

// Roata panoramică (H): disc vertical cu spițe și gondole, mereu orientat spre cameră.
export const WHEELS = [
  { id: 'ferris', x: 370, y: 669, r: 40, hub: 48, color: '#FF5FB4', gondolas: ['#ADE2FF', '#FFE48A', '#C9B8FF', '#7CE0A3'] },
];
