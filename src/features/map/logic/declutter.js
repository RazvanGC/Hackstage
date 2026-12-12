// Așezarea markerelor fără suprapuneri (declutter), în spațiul ecranului.
//
// Rulează pe JS doar când camera se oprește (nu la fiecare cadru): proiectăm fiecare
// element cu aceeași matematică a camerei, apoi îl așezăm "lacom", în ordinea
// priorității. Dacă se suprapune cu ceva deja așezat sau cade sub interfață, întâi
// își pierde eticheta, apoi e ascuns. Selecția, destinația, scenele, tu și prietenii se arată mereu.
// Dimensiunile (px) corespund cu engine/markers.js MARKER_SIZE.
import { project } from '../engine/camera';

const PAD = 4;

const BOX = {
  hero: { w: 46, h: 54 },
  badge: { w: 32, h: 40 },
  dot: { w: 22, h: 22 },
  avatar: { w: 38, h: 46 },
  pulse: { w: 34, h: 42 },
  me: { w: 24, h: 24 },
};

const labelBox = (x, y, text, top = 6) => {
  const w = Math.min(24, text.length) * 6.4 + 10;
  return { x0: x - w / 2, x1: x + w / 2, y0: y + top, y1: y + top + 16 };
};

// eticheta în dreapta iconiței, centrată vertical pe "cap" (dy = înălțimea capului, px)
const sideBox = (x, y, text, dy) => {
  const w = Math.min(24, text.length) * 6.4 + 16;
  return { x0: x + 20, x1: x + 20 + w, y0: y - dy - 9, y1: y - dy + 9 };
};

const iconBox = (x, y, b, centered = false) =>
  centered
    ? { x0: x - b.w / 2, x1: x + b.w / 2, y0: y - b.h / 2, y1: y + b.h / 2 }
    : { x0: x - b.w / 2, x1: x + b.w / 2, y0: y - b.h, y1: y + 2 };

const overlaps = (a, b) => !(a.x1 + PAD < b.x0 || a.x0 - PAD > b.x1 || a.y1 + PAD < b.y0 || a.y0 - PAD > b.y1);
const inside = (a, r) => a.x0 >= r.x0 && a.x1 <= r.x1 && a.y0 >= r.y0 && a.y1 <= r.y1;

// cam: { cx, cy, zoom, rot, tilt, w, h }; safe: dreptunghiul liber de UI; scale: scara markerelor.
export function declutter(scene, cam, safe, scale = 1) {
  if (!cam?.w || !scene) return scene;
  const items = [];
  const scaled = (b) => ({ w: b.w * scale, h: b.h * scale });
  const push = (kind, ref, x, y, box, prio, opts = {}) => {
    const p = project(cam, x, y);
    const label = opts.label ? labelBox(p.x, p.y, opts.label, opts.labelTop) : null;
    // poziție de rezervă pentru etichetă: în dreapta iconiței (folosită de prieteni)
    const alt = label && opts.labelRight != null ? sideBox(p.x, p.y, opts.label, opts.labelRight * scale) : null;
    items.push({ kind, ref, prio, icon: iconBox(p.x, p.y, scaled(box), opts.centered), label, alt, must: !!opts.must, extra: opts.extra ? opts.extra(p) : null });
  };

  if (scene.me) push('me', null, scene.me.x, scene.me.y, BOX.me, 900, { centered: true, must: true });
  scene.markers.forEach((m) => {
    const box = BOX[m.kind] || BOX.badge;
    const wantLabel = m.showLabel ? (m.kind === 'hero' ? m.poi.name.replace('NIBIRU ', '') : m.poi.name) : null;
    push('marker', m, m.poi.x, m.poi.y, box, m.priority ?? 300, {
      must: m.selected || m.kind === 'hero', // scenele sunt reperele hărții: se arată mereu
      label: wantLabel,
      labelTop: m.wait != null ? 26 : 6,
      extra: m.wait != null ? (p) => ({ x0: p.x - 24, x1: p.x + 24, y0: p.y + 4, y1: p.y + 22 }) : null,
    });
  });
  // prietenii se arată mereu (sunt puțini și grupați la zoom mic): ascund ei POI-urile și
  // etichetele de sub ei, nu invers. Doar prenumele cedează la suprapuneri.
  scene.friends.forEach((f) =>
    push('friend', f, f.x, f.y, BOX.avatar, f.selected ? 950 : 850, {
      must: true,
      label: f.showName ? (f.count > 1 ? `${f.count} prieteni` : f.name.split(' ')[0]) : null,
      labelTop: 5,
      labelRight: 27,
    })
  );
  scene.pulses.forEach((p) =>
    push('pulse', p, p.activity.x, p.activity.y, BOX.pulse, p.selected ? 960 : 600 + 100 * p.activity.intensity, {
      must: p.selected,
      extra: p.showGenre ? (q) => ({ x0: q.x - 32, x1: q.x + 32, y0: q.y - 64, y1: q.y - 42 }) : null,
    })
  );
  scene.zoneLabels.forEach((z) => {
    const p = project(cam, z.zone.x, z.zone.y);
    const w = z.text.length * 7.4 + 10;
    items.push({ kind: 'zone', ref: z, prio: z.trend === 'up' ? 450 : 350, icon: { x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y - 14, y1: p.y + (z.trend && !z.compactTrend ? 24 : 4) }, label: null, must: false });
  });

  items.sort((a, b) => b.prio - a.prio);
  const placed = [];
  const hidden = new Set();
  const noLabel = new Set();
  const sideLabel = new Set();
  items.forEach((it) => {
    const boxes = it.extra ? [it.icon, it.extra] : [it.icon];
    // potrivirile filtrului activ (prio ≥ 700) pot sta lângă "Tu" — punctul albastru e desenat deasupra
    const blockers = it.kind === 'marker' && it.prio >= 700 ? placed.filter((p) => !p.me) : placed;
    const ok = boxes.every((b) => inside(b, safe) && blockers.every((p) => !overlaps(b, p)));
    if (!ok && !it.must) {
      hidden.add(it.ref ?? it);
      return;
    }
    // eticheta se verifică față de ce era deja așezat (nu față de propria iconiță, aflată chiar deasupra ei)
    const labelOk = it.label && inside(it.label, safe) && placed.every((p) => !overlaps(it.label, p)) && !boxes.slice(1).some((b) => overlaps(it.label, b));
    const altOk = it.label && !labelOk && it.alt && inside(it.alt, safe) && placed.every((p) => !overlaps(it.alt, p));
    placed.push(...(it.kind === 'me' ? boxes.map((b) => ({ ...b, me: true })) : boxes));
    if (it.label) {
      if (labelOk) placed.push(it.label);
      else if (altOk) {
        placed.push(it.alt);
        sideLabel.add(it.ref);
      } else noLabel.add(it.ref);
    }
  });

  const markers = scene.markers
    .filter((m) => !hidden.has(m))
    .map((m) => (noLabel.has(m) ? { ...m, showLabel: false } : m));
  return {
    ...scene,
    markers,
    hittableMarkers: scene.hittableMarkers.filter((m) => !hidden.has(m)),
    friends: scene.friends
      .filter((f) => !hidden.has(f))
      .map((f) => (noLabel.has(f) ? { ...f, showName: false } : sideLabel.has(f) ? { ...f, nameSide: 'right' } : f)),
    pulses: scene.pulses.filter((p) => !hidden.has(p)),
    zoneLabels: scene.zoneLabels.filter((z) => !hidden.has(z)),
  };
}
