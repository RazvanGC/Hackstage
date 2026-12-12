// Stratul 3D: clădiri extrudate, modele individuale, planete și roata panoramică,
// într-un singur SkPicture regenerat pe UI thread DOAR când se schimbă rotația
// sau înclinarea camerei. Pan și zoom nu îl regenerează (e în coordonate de lume).
//
// Cum funcționează extrudarea (vezi camera.js → heightOffset):
//   ridicarea la înălțimea z = translație în lume cu o(z) = z·tan(tilt)·(sin rot, −cos rot)
//   o piesă [z0, z1]: pereți = [p1+o(z0), p2+o(z0), p2+o(z1), p1+o(z1)], acoperiș = amprenta + o(z1)
// Ordinea: obiectele de la cel mai îndepărtat la cel mai apropiat (painter's),
// iar piesele unui model în ordinea definită (de jos în sus).
import { BlurStyle, PaintStyle, Skia, TileMode } from '@shopify/react-native-skia';
import { BUILDINGS, PLANETS } from '../data/geometry';
import { MODELS, WHEELS } from '../data/models';
import { WORLD } from '../constants';
import { heightOffset, viewDepth } from './camera';
import { shade } from './palette';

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

// Pre-calcul (o singură dată, pe JS): normale exterioare + factor de lumină per muchie.
function edgesOf(poly) {
  const [cx, cy] = centroid(poly);
  const edges = [];
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.01) continue;
    let nx = (y2 - y1) / len;
    let ny = -(x2 - x1) / len;
    // orientăm normala spre exterior (amprentele sunt convexe)
    if (nx * ((x1 + x2) / 2 - cx) + ny * ((y1 + y2) / 2 - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const light = 0.58 + 0.34 * Math.max(0, nx * SUN.x + ny * SUN.y);
    edges.push([x1, y1, x2, y2, nx, ny, light]);
  }
  return edges;
}

const preparePart = (p, cx, cy, sub) => ({
  kind: 0,
  cx,
  cy,
  sub,
  z0: p.z0,
  z1: p.z1,
  color: p.color,
  poly: p.poly,
  edges: edgesOf(p.poly),
  glow: !!p.glow,
  emissive: !!p.emissive,
});

export const EXTRUDED = [
  ...BUILDINGS.flatMap((b) => {
    const [cx, cy] = centroid(b.poly);
    const parts = MODELS[b.id] || [{ poly: b.poly, z0: 0, z1: b.h, color: b.color, glow: b.color === 'magenta' }];
    return parts.map((p, i) => preparePart(p, cx, cy, i));
  }),
  ...PLANETS.map((p) => ({ kind: 1, cx: p.x, cy: p.y, sub: 0, r: p.r, colors: p.colors, ring: !!p.ring })),
  ...WHEELS.map((w) => ({ kind: 2, cx: w.x, cy: w.y, sub: 1, ...w })),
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
    order.sort((a, b) => depth[a] - depth[b] || EXTRUDED[a].sub - EXTRUDED[b].sub);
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
  glow.setColor(Skia.Color(roofs.magenta));
  glow.setAlphaf(0.6);
  glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));
  const stroke = Skia.Paint();
  stroke.setAntiAlias(true);
  stroke.setStyle(PaintStyle.Stroke);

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
      canvas.drawOval(Skia.XYWHRect(-b.r, -b.r * vy, b.r * 2, b.r * 2 * vy), glow);
      glow.setColor(Skia.Color(roofs.magenta));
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

    const roof = roofs[b.color] || roofs.pink;
    const ox0 = unit.x * b.z0;
    const oy0 = unit.y * b.z0;
    const ox1 = unit.x * b.z1;
    const oy1 = unit.y * b.z1;

    if (is3D) {
      for (let e = 0; e < b.edges.length; e++) {
        const [x1, y1, x2, y2, nx, ny, light] = b.edges[e];
        // vizibilă dacă normala "privește" spre cameră (componenta v pozitivă)
        if (-sr * nx + cr * ny <= 0) continue;
        const wall = Skia.PathBuilder.Make();
        wall.moveTo(x1 + ox0, y1 + oy0);
        wall.lineTo(x2 + ox0, y2 + oy0);
        wall.lineTo(x2 + ox1, y2 + oy1);
        wall.lineTo(x1 + ox1, y1 + oy1);
        wall.close();
        paint.setColor(Skia.Color(b.emissive ? roof : shade(roof, light)));
        canvas.drawPath(wall.build(), paint);
      }
    }

    const tb = Skia.PathBuilder.Make();
    tb.moveTo(b.poly[0][0] + ox1, b.poly[0][1] + oy1);
    for (let i = 1; i < b.poly.length; i++) tb.lineTo(b.poly[i][0] + ox1, b.poly[i][1] + oy1);
    tb.close();
    const top = tb.build();
    if (b.glow || b.emissive) canvas.drawPath(top, glow);
    paint.setColor(Skia.Color(roof));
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
