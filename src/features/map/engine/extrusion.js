// Stratul 3D: clădiri extrudate, modele individuale, planete, roata panoramică
// și fasciculele de lumină, într-un singur SkPicture regenerat pe UI thread DOAR
// când se schimbă rotația sau înclinarea camerei. Pan și zoom nu îl regenerează.
//
// Cum funcționează extrudarea (vezi camera.js → heightOffset):
//   ridicarea la înălțimea z = translație în lume cu o(z) = z·tan(tilt)·(sin rot, −cos rot)
//   o piesă [z0, z1]: pereți = [p1+o(z0), p2+o(z0), q2+o(z1), q1+o(z1)], acoperiș = top + o(z1)
//   (q = p pentru prisme; pentru piesele "loft" q vine din `top`, vezi data/models.js)
// Ordinea: obiectele de la cel mai îndepărtat la cel mai apropiat (painter's);
// piesele unui model după `layer`, iar în același strat după adâncimea piesei.
//
// Vizibilitatea unei fețe: proiecția păstrează orientarea (det > 0), deci o față
// e spre cameră dacă patrulaterul ei proiectat are aria cu semn pozitiv (poligoanele
// sunt normalizate la arie pozitivă). Merge și pentru fețe înclinate (acoperișuri).
import { BlendMode, BlurStyle, PaintStyle, Skia, TileMode } from '@shopify/react-native-skia';
import { BUILDINGS, PLANETS } from '../data/geometry';
import { BEAMS, MODELS, WHEELS } from '../data/models';
import { WORLD } from '../constants';
import { heightOffset, viewDepth } from './camera';

// Direcția soarelui (spre nord-vest), aceeași ca umbrele din basePicture.
const SUN = (() => {
  const x = -0.45;
  const y = -0.55;
  const l = Math.hypot(x, y);
  return { x: x / l, y: y / l };
})();

function centroid(poly) {
  const n = poly.length;
  return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n];
}

function signedArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

// Factorul de lumină al unei fețe cu normala exterioară (nx, ny, nz) — nz = 0 la pereți
// verticali (aceeași formulă ca înainte), nz → 1 la acoperișuri (culoarea acoperișului),
// cu un plus de lumină pe pantele întoarse spre soare.
function faceLight(nx, ny, nz) {
  const h = Math.hypot(nx, ny);
  const sun = h > 1e-6 ? Math.max(0, (nx * SUN.x + ny * SUN.y) / h) : 0;
  const wall = 0.58 + 0.34 * sun;
  const roof = 0.94 + 0.16 * sun;
  const up = Math.max(0, Math.min(1, nz));
  return wall * (1 - up) + roof * up;
}

// Pre-calcul (o singură dată, pe JS): fețele laterale cu lumina lor.
//   [x1, y1, x2, y2, tx1, ty1, tx2, ty2, light, colorKey | null]
function facesOf(poly, top, z0, z1, wallColors) {
  const [cx, cy] = centroid(poly);
  const [tcx, tcy] = centroid(top);
  const mx = (cx + tcx) / 2;
  const my = (cy + tcy) / 2;
  const faces = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[j];
    const [tx1, ty1] = top[i];
    const [tx2, ty2] = top[j];
    const lb = Math.hypot(x2 - x1, y2 - y1);
    const lt = Math.hypot(tx2 - tx1, ty2 - ty1);
    if (lb < 0.01 && lt < 0.01) continue;
    // normala 3D = muchie × montant, orientată spre exterior
    const e1 = lb >= 0.01 ? [x2 - x1, y2 - y1, 0] : [tx2 - tx1, ty2 - ty1, 0];
    const e2 = [tx1 - x1, ty1 - y1, z1 - z0];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const fx = (x1 + x2 + tx1 + tx2) / 4 - mx;
    const fy = (y1 + y2 + ty1 + ty2) / 4 - my;
    if (nx * fx + ny * fy < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    faces.push([x1, y1, x2, y2, tx1, ty1, tx2, ty2, faceLight(nx, ny, nz), wallColors ? wallColors[i] || null : null]);
  }
  return faces;
}

function preparePart(p, cx, cy, sub) {
  let poly = p.poly;
  let top = p.top || p.poly;
  let wallColors = p.wallColors || null;
  // normalizare: arie pozitivă (testul de vizibilitate depinde de sens)
  if (signedArea(poly) < 0) {
    poly = [...poly].reverse();
    top = [...top].reverse();
    // muchia i devine muchia n-2-i după inversare
    if (wallColors) wallColors = poly.map((_, i) => p.wallColors[(poly.length * 2 - 2 - i) % poly.length]);
  }
  const [pcx, pcy] = centroid(poly);
  return {
    kind: 0,
    cx,
    cy,
    sub,
    pcx,
    pcy,
    layer: p.layer ?? sub,
    z0: p.z0,
    z1: p.z1,
    color: p.color,
    top,
    hasTop: Math.abs(signedArea(top)) > 1,
    faces: facesOf(poly, top, p.z0, p.z1, wallColors),
    glow: !!p.glow,
    emissive: !!p.emissive,
    // fețe înclinate (acoperișuri, conuri): primesc și contur, ca muchiile să se citească
    loft: !!p.top,
  };
}

export const EXTRUDED = [
  ...BUILDINGS.flatMap((b) => {
    const [cx, cy] = centroid(b.poly);
    const parts = MODELS[b.id] || [{ poly: b.poly, z0: 0, z1: b.h, color: b.color, glow: b.color === 'magenta' }];
    return parts.map((p, i) => preparePart(p, cx, cy, i));
  }),
  ...PLANETS.map((p) => ({ kind: 1, cx: p.x, cy: p.y, pcx: p.x, pcy: p.y, sub: 0, layer: 0, r: p.r, colors: p.colors, ring: !!p.ring })),
  ...WHEELS.map((w) => ({ kind: 2, cx: w.x, cy: w.y, pcx: w.x, pcy: w.y, sub: 1, layer: 1, ...w })),
  // fasciculele se desenează după obiectul lângă care stau (sub mare)
  ...(BEAMS || []).map((m) => ({ kind: 3, cx: m.x, cy: m.y, pcx: m.x, pcy: m.y, sub: 999, layer: 999, ...m })),
];

const BOUNDS = { x: WORLD.minX, y: WORLD.minY, width: WORLD.maxX - WORLD.minX, height: WORLD.maxY - WORLD.minY };

export function buildExtrusionPicture(rot, tilt, roofs, outline) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(BOUNDS.x, BOUNDS.y, BOUNDS.width, BOUNDS.height));

  const unit = heightOffset(rot, tilt, 1);
  const sr = Math.sin(rot);
  const cr = Math.cos(rot);
  const ct = Math.max(Math.cos(tilt), 0.05);
  const st = Math.sin(tilt);
  const is3D = tilt > 0.01;
  // matricea "billboard" la scara lumii (1 unitate = 1 unitate, dar aliniată cu ecranul)
  const billboard = Skia.Matrix([cr, -sr / ct, 0, sr, cr / ct, 0, 0, 0, 1]);

  const order = EXTRUDED.map((_, i) => i);
  if (is3D) {
    const depth = EXTRUDED.map((b) => viewDepth(rot, b.cx, b.cy));
    const pdepth = EXTRUDED.map((b) => viewDepth(rot, b.pcx, b.pcy));
    order.sort(
      (a, b) =>
        depth[a] - depth[b] ||
        EXTRUDED[a].layer - EXTRUDED[b].layer ||
        pdepth[a] - pdepth[b] ||
        EXTRUDED[a].sub - EXTRUDED[b].sub
    );
  }

  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const line = Skia.Paint();
  line.setAntiAlias(true);
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeWidth(1.2);
  line.setColor(Skia.Color(outline));
  const glow = Skia.Paint();
  glow.setAntiAlias(true);
  glow.setStyle(PaintStyle.Stroke);
  glow.setStrokeWidth(4);
  glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));
  const stroke = Skia.Paint();
  stroke.setAntiAlias(true);
  stroke.setStyle(PaintStyle.Stroke);
  // Culori fără parsare de șiruri: hex → [r, g, b] o dată pe cheie, apoi Float32Array direct
  // (Skia.Color("rgb(...)") pe fiecare față costa ~30% din timpul de construcție).
  const rgb = {};
  const tint = (hex, f) => {
    let c = rgb[hex];
    if (!c) {
      const n = parseInt(hex.slice(1), 16);
      c = rgb[hex] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
    return Float32Array.of(Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f), 1);
  };
  const beam = Skia.Paint();
  beam.setAntiAlias(true);
  beam.setBlendMode(BlendMode.Screen);

  for (let k = 0; k < order.length; k++) {
    const b = EXTRUDED[order[k]];

    if (b.kind === 1) {
      // Planetă: sferă (billboard), ridicată la înălțimea razei ca să "stea" pe iarbă.
      canvas.save();
      canvas.translate(b.cx + unit.x * b.r, b.cy + unit.y * b.r);
      canvas.concat(billboard);
      paint.setShader(
        Skia.Shader.MakeRadialGradient(
          { x: -b.r * 0.35, y: -b.r * 0.4 },
          b.r * 1.35,
          [Skia.Color(b.colors[0]), Skia.Color(b.colors[1])],
          null,
          TileMode.Clamp
        )
      );
      canvas.drawCircle(0, 0, b.r, paint);
      paint.setShader(null);
      if (b.ring) {
        stroke.setStrokeWidth(3);
        stroke.setColor(Skia.Color('#E8E1D7'));
        canvas.drawOval(Skia.XYWHRect(-b.r * 1.8, -b.r * 0.45, b.r * 3.6, b.r * 0.9), stroke);
      }
      canvas.restore();
      continue;
    }

    if (b.kind === 2) {
      // Roata panoramică: disc vertical, aliniat cu ecranul; în 2D se vede de sus (cerc).
      const vy = is3D ? Math.max(st, 0.3) : 1;
      const hubZ = is3D ? b.hub : 0;
      canvas.save();
      canvas.translate(b.cx + unit.x * hubZ, b.cy + unit.y * hubZ);
      canvas.concat(billboard);
      const legH = hubZ * st;
      stroke.setColor(Skia.Color(roofs.truss));
      stroke.setStrokeWidth(3);
      if (is3D) {
        canvas.drawLine(0, 0, -b.r * 0.55, legH, stroke);
        canvas.drawLine(0, 0, b.r * 0.55, legH, stroke);
      }
      stroke.setStrokeWidth(1.4);
      stroke.setColor(Skia.Color('rgba(255,255,255,0.75)'));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        canvas.drawLine(0, 0, Math.cos(a) * b.r, Math.sin(a) * b.r * vy, stroke);
      }
      glow.setColor(Skia.Color(b.color));
      glow.setAlphaf(0.6);
      canvas.drawOval(Skia.XYWHRect(-b.r, -b.r * vy, b.r * 2, b.r * 2 * vy), glow);
      stroke.setStrokeWidth(3.5);
      stroke.setColor(Skia.Color(b.color));
      canvas.drawOval(Skia.XYWHRect(-b.r, -b.r * vy, b.r * 2, b.r * 2 * vy), stroke);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        paint.setColor(Skia.Color(b.gondolas[i % b.gondolas.length]));
        canvas.drawCircle(Math.cos(a) * b.r, Math.sin(a) * b.r * vy + 3, 4.2, paint);
      }
      paint.setColor(Skia.Color('#FFFFFF'));
      canvas.drawCircle(0, 0, 4, paint);
      canvas.restore();
      continue;
    }

    if (b.kind === 3) {
      // Fascicul de lumină (doar în 3D): triunghi aliniat cu ecranul, care se stinge spre vârf.
      if (!is3D) continue;
      canvas.save();
      canvas.translate(b.cx + unit.x * b.z, b.cy + unit.y * b.z);
      canvas.concat(billboard);
      const L = b.len * st;
      const sa = Math.sin(b.lean);
      const ca = Math.cos(b.lean);
      const ex = sa * L;
      const ey = -ca * L;
      const bp = Skia.PathBuilder.Make();
      bp.moveTo(-ca * 1.2, -sa * 1.2);
      bp.lineTo(ex - ca * b.w, ey - sa * b.w);
      bp.lineTo(ex + ca * b.w, ey + sa * b.w);
      bp.lineTo(ca * 1.2, sa * 1.2);
      bp.close();
      beam.setShader(
        Skia.Shader.MakeLinearGradient(
          { x: 0, y: 0 },
          { x: ex, y: ey },
          [Skia.Color(roofs[b.color] || b.color), Skia.Color('rgba(0,0,0,0)')],
          null,
          TileMode.Clamp
        )
      );
      beam.setAlphaf(b.alpha ?? 0.5);
      canvas.drawPath(bp.build(), beam);
      canvas.restore();
      continue;
    }

    const roof = roofs[b.color] || roofs.pink;
    const ox0 = unit.x * b.z0;
    const oy0 = unit.y * b.z0;
    const ox1 = unit.x * b.z1;
    const oy1 = unit.y * b.z1;

    // în 2D pereții verticali au arie 0 (sunt săriți de test), dar pantele acoperișurilor
    // se văd de sus — de aceea piesele loft își desenează fețele și în 2D
    if (is3D || b.loft) {
      for (let e = 0; e < b.faces.length; e++) {
        const [x1, y1, x2, y2, tx1, ty1, tx2, ty2, light, ck] = b.faces[e];
        const ax = x1 + ox0;
        const ay = y1 + oy0;
        const bx = x2 + ox0;
        const by = y2 + oy0;
        const cx = tx2 + ox1;
        const cy = ty2 + oy1;
        const dx = tx1 + ox1;
        const dy = ty1 + oy1;
        // aria cu semn a patrulaterului proiectat: > 0 ⇒ fața privește spre cameră
        if (ax * by - bx * ay + (bx * cy - cx * by) + (cx * dy - dx * cy) + (dx * ay - ax * dy) <= 0) continue;
        const wall = Skia.PathBuilder.Make();
        wall.moveTo(ax, ay);
        wall.lineTo(bx, by);
        wall.lineTo(cx, cy);
        wall.lineTo(dx, dy);
        wall.close();
        const c = ck ? roofs[ck] || roof : roof;
        paint.setColor(tint(c, b.emissive ? 1 : light));
        const wp = wall.build();
        canvas.drawPath(wp, paint);
        if (b.loft) canvas.drawPath(wp, line);
      }
    }

    if (!b.hasTop) continue;
    const tb = Skia.PathBuilder.Make();
    tb.moveTo(b.top[0][0] + ox1, b.top[0][1] + oy1);
    for (let i = 1; i < b.top.length; i++) tb.lineTo(b.top[i][0] + ox1, b.top[i][1] + oy1);
    tb.close();
    const top = tb.build();
    if (b.glow || b.emissive) {
      // neonul ia culoarea piesei la suprafețele emisive (ecrane cyan, lămpi calde…)
      glow.setColor(Skia.Color(b.emissive ? roof : roofs.magenta));
      glow.setAlphaf(0.6);
      canvas.drawPath(top, glow);
    }
    paint.setColor(tint(roof, 1));
    canvas.drawPath(top, paint);
    canvas.drawPath(top, line);
  }

  return recorder.finishRecordingAsPicture();
}

// Baza de "diorama": marginile lumii extrudate în JOS, ca harta să pară o
// miniatură care plutește. Desenată sub teren.
const SLAB_DEPTH = 34;
const SLAB_EDGES = (() => {
  const { minX: x0, minY: y0, maxX: x1, maxY: y1 } = WORLD;
  // [x1, y1, x2, y2, nx, ny]
  return [
    [x0, y0, x1, y0, 0, -1],
    [x1, y0, x1, y1, 1, 0],
    [x1, y1, x0, y1, 0, 1],
    [x0, y1, x0, y0, -1, 0],
  ];
})();

export function buildSlabPicture(rot, tilt, colors) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const pad = 400;
  const canvas = recorder.beginRecording(
    Skia.XYWHRect(BOUNDS.x - pad, BOUNDS.y - pad, BOUNDS.width + pad * 2, BOUNDS.height + pad * 2)
  );
  if (tilt > 0.01) {
    const o = heightOffset(rot, tilt, -SLAB_DEPTH);
    const sr = Math.sin(rot);
    const cr = Math.cos(rot);
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    for (let i = 0; i < SLAB_EDGES.length; i++) {
      const [x1, y1, x2, y2, nx, ny] = SLAB_EDGES[i];
      if (-sr * nx + cr * ny <= 0) continue;
      const b = Skia.PathBuilder.Make();
      b.moveTo(x1, y1);
      b.lineTo(x2, y2);
      b.lineTo(x2 + o.x, y2 + o.y);
      b.lineTo(x1 + o.x, y1 + o.y);
      b.close();
      paint.setShader(
        Skia.Shader.MakeLinearGradient(
          { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
          { x: (x1 + x2) / 2 + o.x, y: (y1 + y2) / 2 + o.y },
          [Skia.Color(colors[0]), Skia.Color(colors[1])],
          null,
          TileMode.Clamp
        )
      );
      canvas.drawPath(b.build(), paint);
    }
  }
  return recorder.finishRecordingAsPicture();
}
