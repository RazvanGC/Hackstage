// Generatoare de forme (poligoane) refolosite de geometrie și de modelele 3D.
// Toate rulează o singură dată, la import. Poligoanele sunt [[x, y], ...].

export function rng(seed) {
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

export const rect = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

// Dreptunghi rotit în jurul centrului (cx, cy).
export function orientedRect(cx, cy, w, h, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

export function regularPolygon(cx, cy, r, sides, start = 0) {
  return Array.from({ length: sides }, (_, i) => {
    const a = start + (i / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

// Bandă în formă de arc (pentru peluzele curbe din food court).
export function arcBand(cx, cy, r1, r2, a1, a2, steps = 18) {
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
export function alongLine(points, spacing, jitter, seed) {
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

export function cluster(cx, cy, radius, count, seed) {
  const rand = rng(seed);
  return Array.from({ length: count }, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * radius;
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: 9 + rand() * 7 };
  });
}

export const DEG = Math.PI / 180;

// Dreptunghiul orientat minim al unui poligon convex: { x, y (centru), L (latura lungă),
// W, angle (direcția laturii lungi, 0..π) }. Folosit ca "cadru" al clădirilor oficiale.
export function obb(poly) {
  let best = null;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const ang = Math.atan2(by - ay, bx - ax);
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    let u0 = Infinity;
    let u1 = -Infinity;
    let v0 = Infinity;
    let v1 = -Infinity;
    for (const [x, y] of poly) {
      const u = x * c + y * s;
      const v = -x * s + y * c;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area - 1e-6) {
      const cu = (u0 + u1) / 2;
      const cv = (v0 + v1) / 2;
      best = { area, ang, a: u1 - u0, b: v1 - v0, x: cu * c - cv * s, y: cu * s + cv * c };
    }
  }
  let { ang, a: L, b: W } = best;
  if (W > L) {
    [L, W] = [W, L];
    ang += Math.PI / 2;
  }
  ang = ((ang % Math.PI) + Math.PI) % Math.PI;
  return { x: best.x, y: best.y, L, W, angle: ang };
}

// Mută un desen dintr-un cadru vechi în altul nou: p → cadrul vechi (u, v) → scalare
// (su, sv) → cadrul nou. Cadru = { x, y, angle }. Folosit ca modelele 3D desenate pe
// harta veche să ajungă exact pe amprenta oficială (vezi data/models.js).
export function frameMap(from, to, su = 1, sv = su) {
  const c0 = Math.cos(from.angle || 0);
  const s0 = Math.sin(from.angle || 0);
  const c1 = Math.cos(to.angle || 0);
  const s1 = Math.sin(to.angle || 0);
  const pt = ([x, y]) => {
    const dx = x - from.x;
    const dy = y - from.y;
    const u = (dx * c0 + dy * s0) * su;
    const v = (-dx * s0 + dy * c0) * sv;
    return [to.x + u * c1 - v * s1, to.y + u * s1 + v * c1];
  };
  return { pt, poly: (p) => p.map(pt), su, sv, dAngle: (to.angle || 0) - (from.angle || 0) };
}
