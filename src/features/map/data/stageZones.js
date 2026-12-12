// Zonele de destinație din fața scenelor (spec. 2.0 §11). Configurația reală a
// fiecărui festival se confirmă cu organizatorii; aici e o propunere demonstrativă.
//   node     – nodul din graful pietonal unde se termină ruta
//   share    – cât de dens e locul față de media zonei scenei (fața e mai densă)
//   restricted – acces doar cu permisiune (ex. VIP)
//   accessible – există traseu fără nisip/trepte (dacă infrastructura e confirmată)
import { rect } from './shapes';

export const STAGE_ZONES = [
  // NIBIRU Arena (scena e la sud; publicul vine dinspre nord)
  { id: 'arena-front', stageId: 'arena', label: 'Aproape de scenă', pref: 'front', node: 'arenaFront', poly: rect(700, 1070, 136, 44), share: 1.3, accessible: true },
  { id: 'arena-center', stageId: 'arena', label: 'Central', pref: 'center', node: 'arenaC', poly: rect(700, 1010, 136, 58), share: 1.05, accessible: true },
  { id: 'arena-back', stageId: 'arena', label: 'În spate (mai mult spațiu)', pref: 'back', node: 'arenaBack', poly: rect(690, 930, 156, 78), share: 0.72, accessible: true },
  { id: 'arena-left', stageId: 'arena', label: 'Lateral stânga', pref: 'side', node: 'arenaLeft', poly: rect(668, 1012, 30, 96), share: 0.88, accessible: true },
  { id: 'arena-right', stageId: 'arena', label: 'Lateral dreapta', pref: 'side', node: 'arenaRight', poly: rect(838, 1012, 20, 96), share: 0.9, accessible: true },
  { id: 'arena-vip', stageId: 'arena', label: 'VIP', pref: 'vip', node: 'arenaVip', poly: rect(860, 1010, 42, 54), share: 0.5, restricted: 'VIP', accessible: true },
  // Central Stage (publicul e la vest de scenă)
  { id: 'central-front', stageId: 'central-stage', label: 'Aproape de scenă', pref: 'front', node: 'cFront', poly: rect(1150, 476, 60, 40), share: 1.25, accessible: true },
  { id: 'central-center', stageId: 'central-stage', label: 'Central', pref: 'center', node: 'bFront', poly: rect(1110, 510, 70, 46), share: 1.0, accessible: true },
  { id: 'central-back', stageId: 'central-stage', label: 'În spate', pref: 'back', node: 'cBack', poly: rect(1070, 550, 60, 40), share: 0.7, accessible: true },
  { id: 'central-side', stageId: 'central-stage', label: 'Lateral', pref: 'side', node: 'cSide', poly: rect(1200, 540, 40, 40), share: 0.85, accessible: true },
];

export const STAGE_ZONE_ZONEID = { arena: 'z-arena', 'central-stage': 'z-central' };
