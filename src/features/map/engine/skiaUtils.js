// Mici utilitare Skia, folosite atât pe JS thread cât și în worklet-uri.
import { PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia';

// points: [[x, y], ...]
export function polyPath(points, close = true) {
  'worklet';
  const p = Skia.PathBuilder.Make();
  p.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) p.lineTo(points[i][0], points[i][1]);
  if (close) p.close();
  return p.build();
}

// Adaugă un poligon într-un SkPathBuilder (pentru a desena multe forme dintr-un singur drawPath).
export function addPoly(path, points, dx = 0, dy = 0) {
  'worklet';
  path.moveTo(points[0][0] + dx, points[0][1] + dy);
  for (let i = 1; i < points.length; i++) path.lineTo(points[i][0] + dx, points[i][1] + dy);
  path.close();
}

// Polilinie netezită (curbe quadratice prin mijlocul segmentelor).
export function smoothPath(points) {
  'worklet';
  const p = Skia.PathBuilder.Make();
  p.moveTo(points[0][0], points[0][1]);
  if (points.length === 2) {
    p.lineTo(points[1][0], points[1][1]);
    return p.build();
  }
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    p.quadTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  const last = points[points.length - 1];
  p.lineTo(last[0], last[1]);
  return p.build();
}

export function fillPaint(color, alpha = 1) {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  if (alpha < 1) paint.setAlphaf(alpha);
  return paint;
}

export function strokePaint(color, width, { cap = 'round', alpha = 1 } = {}) {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(cap === 'round' ? StrokeCap.Round : StrokeCap.Butt);
  paint.setStrokeJoin(StrokeJoin.Round);
  if (alpha < 1) paint.setAlphaf(alpha);
  return paint;
}

export function worldRect(world) {
  'worklet';
  return Skia.XYWHRect(world.minX, world.minY, world.maxX - world.minX, world.maxY - world.minY);
}
