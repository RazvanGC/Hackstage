// Stratul 3D: clădiri extrudate + planete (sfere), într-un singur SkPicture
// regenerat pe UI thread DOAR când se schimbă rotația sau înclinarea camerei.
// Pan și zoom nu îl regenerează (picture-ul e în coordonate de lume).
//
// Cum funcționează extrudarea (vezi camera.js → heightOffset):
//   ridicarea la înălțimea z = translație în lume cu o = z·tan(tilt)·(sin rot, −cos rot)
//   acoperiș = amprenta translatată cu o
//   perete   = patrulaterul [p1, p2, p2+o, p1+o] pentru fiecare muchie vizibilă
// Ordinea de desenare: de la cel mai îndepărtat la cel mai apropiat (painter's).
import { BlurStyle, PaintStyle, Skia, TileMode } from '@shopify/react-native-skia';
import { BUILDINGS, PLANETS } from '../data/geometry';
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

// Pre-calcul (o singură dată, pe JS): centroid + normale exterioare + factor de lumină per muchie.
function prepare(b) {
  const n = b.poly.length;
  const cx = b.poly.reduce((s, p) => s + p[0], 0) / n;
  const cy = b.poly.reduce((s, p) => s + p[1], 0) / n;
  const edges = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = b.poly[i];
    const [x2, y2] = b.poly[(i + 1) % n];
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
  return { kind: 0, cx, cy, h: b.h, color: b.color, poly: b.poly, edges, glow: b.color === 'magenta' };
}

export const EXTRUDED = [
  ...BUILDINGS.map(prepare),
  ...PLANETS.map((p) => ({ kind: 1, cx: p.x, cy: p.y, r: p.r, colors: p.colors, ring: !!p.ring })),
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
  const is3D = tilt > 0.01;

  const order = EXTRUDED.map((_, i) => i);
  if (is3D) {
    const depth = EXTRUDED.map((b) => viewDepth(rot, b.cx, b.cy));
    order.sort((a, b) => depth[a] - depth[b]);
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
  glow.setAlphaf(0.55);
  glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));

  for (let k = 0; k < order.length; k++) {
    const b = EXTRUDED[order[k]];

    if (b.kind === 1) {
      // Planetă: sferă în spațiul ecranului (billboard independent de zoom),
      // ridicată la înălțimea razei ca să "stea" pe iarbă.
      const ox = b.cx + unit.x * b.r;
      const oy = b.cy + unit.y * b.r;
      canvas.save();
      canvas.translate(ox, oy);
      canvas.concat(Skia.Matrix([cr, -sr / ct, 0, sr, cr / ct, 0, 0, 0, 1]));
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
        line.setStrokeWidth(3);
        line.setColor(Skia.Color('#E8E1D7'));
        canvas.drawOval(Skia.XYWHRect(-b.r * 1.8, -b.r * 0.45, b.r * 3.6, b.r * 0.9), line);
        line.setStrokeWidth(1.2);
        line.setColor(Skia.Color(outline));
      }
      canvas.restore();
      continue;
    }

    const roof = roofs[b.color];
    const ox = unit.x * b.h;
    const oy = unit.y * b.h;

    if (is3D) {
      for (let e = 0; e < b.edges.length; e++) {
        const [x1, y1, x2, y2, nx, ny, light] = b.edges[e];
        // vizibilă dacă normala "privește" spre cameră (componenta v pozitivă)
        if (-sr * nx + cr * ny <= 0) continue;
        const wall = Skia.PathBuilder.Make();
        wall.moveTo(x1, y1);
        wall.lineTo(x2, y2);
        wall.lineTo(x2 + ox, y2 + oy);
        wall.lineTo(x1 + ox, y1 + oy);
        wall.close();
        paint.setColor(Skia.Color(shade(roof, light)));
        canvas.drawPath(wall.build(), paint);
      }
    }

    const tb = Skia.PathBuilder.Make();
    tb.moveTo(b.poly[0][0] + ox, b.poly[0][1] + oy);
    for (let i = 1; i < b.poly.length; i++) tb.lineTo(b.poly[i][0] + ox, b.poly[i][1] + oy);
    tb.close();
    const top = tb.build();
    if (b.glow) canvas.drawPath(top, glow);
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
