// Zonele de destinație din fața scenelor (spec. 2.0 §11). Configurația reală a
// fiecărui festival se confirmă cu organizatorii; aici e o propunere demonstrativă.
//   node     – nodul din graful pietonal unde se termină ruta
//   share    – cât de dens e locul față de media zonei scenei (fața e mai densă)
//   restricted – acces doar cu permisiune (ex. VIP)
//   accessible – există traseu fără nisip/trepte (dacă infrastructura e confirmată)
import { DEG, rect } from './shapes';

// Central Stage e rotită (35,4° pe harta oficială, nib-350): zonele se definesc în sistemul
// scenei — u de-a lungul scenei, v spre public (sud-vest), în unități de lume.
const CS = { x: 970.4, y: 176, a: 35.4 * DEG };
function stageQuad(u0, u1, v0, v1) {
  const c = Math.cos(CS.a);
  const s = Math.sin(CS.a);
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [
    Math.round((CS.x + u * c - v * s) * 10) / 10,
    Math.round((CS.y + u * s + v * c) * 10) / 10,
  ]);
}

export const STAGE_ZONES = [
  // NIBIRU Arena: Scena 02 (nib-189) e la sud, x 576–702; publicul stă pe platoul din fața ei
  { id: 'arena-front', stageId: 'arena', label: 'Aproape de scenă', pref: 'front', node: 'arenaFront', poly: rect(590, 668, 96, 32), share: 1.3, accessible: true },
  { id: 'arena-center', stageId: 'arena', label: 'Central', pref: 'center', node: 'arenaC', poly: rect(590, 618, 96, 50), share: 1.05, accessible: true },
  { id: 'arena-back', stageId: 'arena', label: 'În spate (mai mult spațiu)', pref: 'back', node: 'arenaBack', poly: rect(575, 565, 128, 53), share: 0.72, accessible: true },
  { id: 'arena-left', stageId: 'arena', label: 'Lateral stânga', pref: 'side', node: 'arenaLeft', poly: rect(556, 600, 34, 98), share: 0.88, accessible: true },
  { id: 'arena-right', stageId: 'arena', label: 'Lateral dreapta', pref: 'side', node: 'arenaRight', poly: rect(686, 600, 20, 98), share: 0.9, accessible: true },
  { id: 'arena-vip', stageId: 'arena', label: 'VIP (lângă BAR 16)', pref: 'vip', node: 'arenaVip', poly: rect(706, 592, 36, 28), share: 0.5, restricted: 'VIP', accessible: true },
  // Central Stage (publicul e pe piațeta de la sud-vest de scenă)
  { id: 'central-front', stageId: 'central-stage', label: 'Aproape de scenă', pref: 'front', node: 'cFront', poly: stageQuad(-35, 35, 20, 38), share: 1.25, accessible: true },
  { id: 'central-center', stageId: 'central-stage', label: 'Central', pref: 'center', node: 'bFront', poly: stageQuad(-40, 40, 38, 62), share: 1.0, accessible: true },
  { id: 'central-back', stageId: 'central-stage', label: 'În spate', pref: 'back', node: 'cBack', poly: stageQuad(-45, 45, 62, 92), share: 0.7, accessible: true },
  { id: 'central-side', stageId: 'central-stage', label: 'Lateral', pref: 'side', node: 'cSide', poly: stageQuad(45, 75, 25, 55), share: 0.85, accessible: true },
];

export const STAGE_ZONE_ZONEID = { arena: 'z-arena', 'central-stage': 'z-central' };
