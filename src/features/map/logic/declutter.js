// Așezarea markerelor fără suprapuneri (declutter), în spațiul ecranului.
//
// Rulează pe JS doar când camera se oprește (nu la fiecare cadru): proiectăm fiecare
// element cu aceeași matematică a camerei, apoi îl așezăm "lacom", în ordinea
// priorității. Dacă se suprapune cu ceva deja așezat sau cade sub interfață, un loc își pierde
// întâi eticheta, apoi pastila cu timpul de așteptare, și e ascuns doar când nici iconița nu mai
// are loc. Potrivirile filtrului activ sunt mai încăpățânate: iconița lor cedează doar în fața
// altei iconițe (nu a unei etichete), ca să vezi toate rezultatele filtrului.
// Selecția, destinația, scenele, tu și prietenii se arată mereu.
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
// fără spațiu de siguranță: între piesele aceluiași marker (eticheta stă lipită sub pastila lui)
const touches = (a, b) => !(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1);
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
    items.push({
      kind, ref, prio, icon: iconBox(p.x, p.y, scaled(box), opts.centered), label, alt, must: !!opts.must,
      extra: opts.extra ? opts.extra(p) : null,
      // eticheta fără pastilă deasupra ei (când pastila nu are loc)
      bare: opts.label && opts.extra ? labelBox(p.x, p.y, opts.label, 6) : null,
    });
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
  const placed = []; // { x0, x1, y0, y1, icon?: true, me?: true }
  const hidden = new Set();
  const noLabel = new Set();
  const noWait = new Set();
  const sideLabel = new Set();
  const free = (box, against = placed) => inside(box, safe) && against.every((p) => !overlaps(box, p));
  items.forEach((it) => {
    const marker = it.kind === 'marker';
    if (!marker) {
      // prieteni, petreceri, etichete de zonă, tu: totul sau nimic
      const boxes = it.extra ? [it.icon, it.extra] : [it.icon];
      if (!boxes.every((b) => free(b)) && !it.must) {
        hidden.add(it.ref ?? it);
        return;
      }
      const labelOk = it.label && free(it.label);
      const altOk = it.label && !labelOk && it.alt && free(it.alt);
      placed.push(...boxes.map((b) => ({ ...b, icon: true, me: it.kind === 'me' })));
      if (it.label) {
        if (labelOk) placed.push(it.label);
        else if (altOk) {
          placed.push(it.alt);
          sideLabel.add(it.ref);
        } else noLabel.add(it.ref);
      }
      return;
    }
    // potrivirile filtrului activ (prio ≥ 700) cedează doar în fața altei iconițe și pot sta lângă
    // „Tu” — punctul albastru e desenat deasupra
    const match = it.prio >= 700;
    const iconOk = free(it.icon, match ? placed.filter((p) => p.icon && !p.me) : placed);
    if (!iconOk && !it.must) {
      hidden.add(it.ref);
      return;
    }
    const waitOk = !!it.extra && free(it.extra, match ? placed.filter((p) => !p.me) : placed);
    if (it.extra && !waitOk) noWait.add(it.ref);
    // eticheta: sub pastilă dacă pastila a rămas, altfel direct sub iconiță; se verifică față de ce
    // era deja așezat (propria iconiță și pastilă stau chiar deasupra ei)
    const label = it.extra && !waitOk ? it.bare : it.label;
    const labelOk = !!label && free(label) && !(waitOk && touches(label, it.extra));
    placed.push({ ...it.icon, icon: true });
    if (waitOk) placed.push(it.extra);
    if (it.label) {
      if (labelOk) placed.push(label);
      else noLabel.add(it.ref);
    }
  });

  const markers = scene.markers
    .filter((m) => !hidden.has(m))
    .map((m) => (noLabel.has(m) || noWait.has(m) ? { ...m, showLabel: m.showLabel && !noLabel.has(m), wait: noWait.has(m) ? null : m.wait } : m));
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
