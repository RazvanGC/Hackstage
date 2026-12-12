// Ce s-a atins la un tap? Proiectăm markerele pe ecran cu aceeași matematică
// a camerei (engine/camera.js) și alegem cel mai apropiat; altfel verificăm
// amprentele clădirilor care au un POI asociat.
import { project, unproject, heightOffset } from '../engine/camera';
import { BUILDINGS } from '../data/geometry';
import { MODELS } from '../data/models';
import { pointInPolygon } from './geo';

// Înălțimea reală a fiecărei clădiri (modelele pot fi mai înalte decât amprenta).
const TOP = Object.fromEntries(BUILDINGS.map((b) => [b.id, MODELS[b.id] ? Math.max(...MODELS[b.id].map((m) => m.z1)) : b.h]));

// Centrul "capului" fiecărui tip de marker, în px deasupra punctului de pe sol (vezi engine/markers.js MARKER_SIZE).
const HEAD = { hero: 30, badge: 21, dot: 10, avatar: 27, participant: 16, pulse: 22 };

const TOUCH_RADIUS = 30; // px

export function hitTest(cam, scene, sx, sy, markerScale = 1) {
  let best = null;
  let bestD = TOUCH_RADIUS;

  const consider = (type, id, x, y, headOffset) => {
    const p = project(cam, x, y);
    const d = Math.hypot(p.x - sx, p.y - (sy + headOffset * markerScale));
    if (d < bestD) {
      bestD = d;
      best = { type, id };
    }
  };

  (scene.participants || []).forEach((p) => !p.isMe && consider('friend', p.id, p.x, p.y, HEAD.participant));
  scene.friends.forEach((f) =>
    consider(f.count > 1 ? 'cluster' : 'friend', f.count > 1 ? f.members[0] : f.id, f.x, f.y, HEAD.avatar)
  );
  if (best) return best; // prietenii au prioritate (stau deasupra)
  (scene.pulses || []).forEach((p) => consider('activity', p.activity.id, p.activity.x, p.activity.y, HEAD.pulse));
  (scene.buses || []).forEach((b) => consider('poi', b.stopId, b.x, b.y, 20));
  if (best) return best;
  scene.hittableMarkers.forEach((m) => !m.hidden && consider('poi', m.poi.id, m.poi.x, m.poi.y, HEAD[m.kind] ?? HEAD.badge));
  if (best) return best;

  // Clădiri: verificăm acoperișul (amprenta ridicată), apoi amprenta de la sol.
  const g = unproject(cam, sx, sy);
  for (const b of BUILDINGS) {
    if (!b.poiId) continue;
    const o = heightOffset(cam.rot, cam.tilt, TOP[b.id]);
    if (pointInPolygon(g.x - o.x, g.y - o.y, b.poly) || pointInPolygon(g.x, g.y, b.poly)) {
      return { type: 'poi', id: b.poiId };
    }
  }
  return null;
}
