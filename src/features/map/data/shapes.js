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
