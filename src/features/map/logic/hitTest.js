// Ce s-a atins la un tap? Proiectăm markerele pe ecran cu aceeași matematică
// a camerei (engine/camera.js) și alegem cel mai apropiat; altfel verificăm
// amprentele clădirilor care au un POI asociat.
import { project, unproject, heightOffset } from '../engine/camera';
import { BUILDINGS } from '../data/geometry';
import { pointInPolygon } from './geo';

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

  (scene.participants || []).forEach((p) => !p.isMe && consider('friend', p.id, p.x, p.y, 16));
  scene.friends.forEach((f) => consider(f.count > 1 ? 'cluster' : 'friend', f.count > 1 ? f.members[0] : f.id, f.x, f.y, 24));
  if (best) return best; // prietenii au prioritate (stau deasupra)
  (scene.pulses || []).forEach((p) => consider('activity', p.activity.id, p.activity.x, p.activity.y, 24));
  (scene.buses || []).forEach((b) => consider('poi', b.stopId, b.x, b.y, 20));
  if (best) return best;
  scene.hittableMarkers.forEach((m) => consider('poi', m.poi.id, m.poi.x, m.poi.y, m.poi.category === 'stage' ? 28 : 24));
  if (best) return best;

  // Clădiri: verificăm acoperișul (amprenta ridicată), apoi amprenta de la sol.
  const g = unproject(cam, sx, sy);
  for (const b of BUILDINGS) {
    if (!b.poiId) continue;
    const o = heightOffset(cam.rot, cam.tilt, b.h);
    if (pointInPolygon(g.x - o.x, g.y - o.y, b.poly) || pointInPolygon(g.x, g.y, b.poly)) {
      return { type: 'poi', id: b.poiId };
    }
  }
  return null;
}
