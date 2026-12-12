// Stratul de bază (teren, alei, decor plat, umbre), înregistrat O SINGURĂ DATĂ
// ca SkPicture. La fiecare cadru GPU-ul doar re-aplică matricea camerei peste el,
// deci pan/zoom/rotate costă practic zero pe JS.
import { BlurStyle, Skia, TileMode } from '@shopify/react-native-skia';
import { ALLEYS, BUILDINGS, DECOR, PALMS, TERRAIN, TREES } from '../data/geometry';
import { WORLD } from '../constants';
import { addPoly, fillPaint, polyPath, smoothPath, strokePaint, worldRect } from './skiaUtils';

const SHADOW = { x: 0.45, y: 0.55 }; // direcția umbrei (soare din nord-vest), per unitate de înălțime

function drawPolys(canvas, polys, paint) {
  const path = Skia.PathBuilder.Make();
  polys.forEach((poly) => addPoly(path, poly));
  canvas.drawPath(path.build(), paint);
}

function drawGroundLabel(canvas, font, text, x, y, color, angle = 0, size = 30) {
  if (!font) return;
  canvas.save();
  canvas.translate(x, y);
  if (angle) canvas.rotate(angle, 0, 0);
  const scale = size / font.getSize();
  canvas.scale(scale, scale);
  const width = font.measureText(text).width;
  canvas.drawText(text, -width / 2, 0, fillPaint(color), font);
  canvas.restore();
}

export function buildBasePicture(pal, font) {
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(worldRect(WORLD));

  // 1. Sol exterior + context
  canvas.drawRect(worldRect(WORLD), fillPaint(pal.land));
  canvas.drawPath(polyPath(TERRAIN.camping), fillPaint(pal.camping));
  canvas.drawPath(polyPath(TERRAIN.town), fillPaint(pal.town));
  canvas.drawPath(polyPath(TERRAIN.parking), fillPaint(pal.parking));
  canvas.drawPath(polyPath(TERRAIN.busStation), fillPaint(pal.plaza));

  const parkLine = strokePaint(pal.parkingLine, 2);
  DECOR.parkingRows.forEach((r) => {
    canvas.drawLine(r.x1, r.y, r.x2, r.y, parkLine);
    for (let x = r.x1; x < r.x2; x += 22) canvas.drawLine(x, r.y - 14, x, r.y + 14, parkLine);
  });

  TERRAIN.roads.forEach((road) => {
    canvas.drawPath(smoothPath(road.points), strokePaint(pal.road, road.width, { cap: 'butt' }));
    const dash = strokePaint(pal.roadLine, 2, { cap: 'butt' });
    dash.setPathEffect(Skia.PathEffect.MakeDash([16, 14], 0));
    canvas.drawPath(smoothPath(road.points), dash);
  });

  // Camping — corturi
  DECOR.tents.forEach((t, i) => {
    canvas.drawRect(Skia.XYWHRect(t.x, t.y, t.w, t.h), fillPaint(i % 3 ? pal.tent : pal.tentAlt, 0.75));
  });

  // Calea ferată
  const rail = DECOR.rail;
  canvas.drawRect(Skia.XYWHRect(rail.x - 9, rail.y1, 18, rail.y2 - rail.y1), fillPaint(pal.rail));
  const sleeper = strokePaint(pal.railLine, 2, { cap: 'butt', alpha: 0.5 });
  for (let y = rail.y1; y < rail.y2; y += 10) canvas.drawLine(rail.x - 8, y, rail.x + 8, y, sleeper);
  const railLine = strokePaint(pal.railLine, 1.6, { cap: 'butt' });
  canvas.drawLine(rail.x - 4, rail.y1, rail.x - 4, rail.y2, railLine);
  canvas.drawLine(rail.x + 4, rail.y1, rail.x + 4, rail.y2, railLine);
  canvas.drawPath(polyPath(DECOR.platform), fillPaint(pal.plaza));

  // 2. Plaja, complexul, marea
  canvas.drawPath(polyPath(TERRAIN.beach), fillPaint(pal.beach));
  canvas.drawPath(polyPath(TERRAIN.complex), fillPaint(pal.complex));
  canvas.drawPath(polyPath(TERRAIN.complex), strokePaint(pal.lawnEdge, 3, { alpha: 0.6 }));

  const sea = polyPath(TERRAIN.sea);
  canvas.drawPath(sea, fillPaint(pal.sea));
  const seaDepth = fillPaint(pal.seaDeep);
  seaDepth.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 1460, y: 0 },
      { x: 1700, y: 0 },
      [Skia.Color(pal.sea), Skia.Color(pal.seaDeep)],
      null,
      TileMode.Clamp
    )
  );
  canvas.drawPath(sea, seaDepth);
  const wave = strokePaint(pal.wave, 2.5);
  for (let y = -40; y < 1440; y += 64) {
    for (let k = 0; k < 3; k++) {
      const x = 1520 + k * 56 + ((y / 64) % 2) * 26;
      const p = Skia.PathBuilder.Make();
      p.moveTo(x, y);
      p.quadTo(x + 9, y - 6, x + 18, y);
      p.quadTo(x + 27, y + 6, x + 36, y);
      canvas.drawPath(p.build(), wave);
    }
  }
  // Linia spumei pe țărm
  const foam = strokePaint('#FFFFFF', 3, { alpha: 0.12 });
  canvas.drawPath(smoothPath(TERRAIN.sea.slice(0, 11)), foam);

  // 3. Piețe pavate, peluze, alei
  drawPolys(canvas, TERRAIN.plazas, fillPaint(pal.plaza));
  const plazaLine = strokePaint(pal.plazaLine, 1.5);
  TERRAIN.plazas.forEach((poly) => canvas.drawPath(polyPath(poly), plazaLine));

  drawPolys(canvas, TERRAIN.lawns, fillPaint(pal.lawn));
  TERRAIN.lawns.forEach((poly) => canvas.drawPath(polyPath(poly), strokePaint(pal.lawnEdge, 2.5)));

  ALLEYS.forEach((a) => {
    const p = smoothPath(a.points);
    canvas.drawPath(p, strokePaint(pal.lawnEdge, a.width + 4));
    canvas.drawPath(p, strokePaint(pal.alley, a.width));
  });

  TERRAIN.roundabouts.forEach((r) => {
    canvas.drawCircle(r.x, r.y, r.r + 10, fillPaint(pal.alley));
    canvas.drawCircle(r.x, r.y, r.r, fillPaint(pal.lawn));
    canvas.drawCircle(r.x, r.y, r.r, strokePaint(pal.roundaboutRing, 3));
  });

  // Terenuri de sport
  TERRAIN.courts.forEach((c) => {
    const p = polyPath(c.poly);
    canvas.drawPath(p, fillPaint(pal[c.color]));
    if (c.lines) {
      const xs = c.poly.map((pt) => pt[0]);
      const ys = c.poly.map((pt) => pt[1]);
      const x0 = Math.min(...xs) + 5;
      const y0 = Math.min(...ys) + 5;
      const x1 = Math.max(...xs) - 5;
      const y1 = Math.max(...ys) - 5;
      const line = strokePaint(pal.courtLine, 1.5, { cap: 'butt' });
      canvas.drawRect(Skia.XYWHRect(x0, y0, x1 - x0, y1 - y0), line);
      canvas.drawLine(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, line);
    }
  });

  // Logo-ul din arena + roata din parcul de distracții (vedere de sus)
  const logo = DECOR.arenaLogo;
  canvas.drawCircle(logo.x, logo.y, logo.r, strokePaint(pal.roofs.pink, 4, { alpha: 0.5 }));
  canvas.drawCircle(logo.x, logo.y, logo.r * 0.55, strokePaint(pal.roofs.pink, 3, { alpha: 0.35 }));
  canvas.drawCircle(logo.x, logo.y, 7, fillPaint(pal.roofs.pink, 0.6));

  const fw = DECOR.ferrisWheel;
  const spoke = strokePaint(pal.roofs.pink, 2.5, { alpha: 0.9 });
  canvas.drawCircle(fw.x, fw.y, fw.r, strokePaint(pal.roofs.magenta, 5));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    canvas.drawLine(fw.x, fw.y, fw.x + Math.cos(a) * fw.r, fw.y + Math.sin(a) * fw.r, spoke);
    canvas.drawCircle(fw.x + Math.cos(a) * fw.r, fw.y + Math.sin(a) * fw.r, 4.5, fillPaint(pal.roofs.lilac));
  }

  // 4. Umbre (statice: soarele nu se mișcă odată cu camera)
  const shadowPaint = fillPaint(pal.buildingShadow);
  shadowPaint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 4, true));
  const shadows = Skia.PathBuilder.Make();
  BUILDINGS.forEach((b) => {
    const k = Math.min(b.h, 30);
    addPoly(shadows, b.poly, k * SHADOW.x, k * SHADOW.y);
  });
  canvas.drawPath(shadows.build(), shadowPaint);

  const treeShadow = fillPaint(pal.treeShadow);
  treeShadow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 3, true));
  const tShadows = Skia.PathBuilder.Make();
  [...TREES, ...PALMS].forEach((t) => tShadows.addCircle(t.x + 5, t.y + 6, t.r * 0.9));
  canvas.drawPath(tShadows.build(), treeShadow);

  // Tiroliana (cablu)
  const [z1, z2] = DECOR.zipline;
  canvas.drawLine(z1[0], z1[1], z2[0], z2[1], strokePaint(pal.label, 1.5, { alpha: 0.5 }));

  // 5. Etichete "pictate" pe sol
  drawGroundLabel(canvas, font, 'CAMPING', 420, 245, pal.labelMuted, 0, 30);
  drawGroundLabel(canvas, font, 'PARCARE', -210, 40, pal.labelMuted, 0, 32);
  drawGroundLabel(canvas, font, 'STAȚIE AUTOBUZ', -180, 345, pal.labelMuted, 0, 18);
  drawGroundLabel(canvas, font, 'GARA COSTINEȘTI', -156, 1250, pal.labelMuted, 0, 20);
  drawGroundLabel(canvas, font, 'CALEA FERATĂ COSTINEȘTI – CONSTANȚA', -28, 800, pal.labelMuted, -Math.PI / 2, 18);
  drawGroundLabel(canvas, font, 'COSTINEȘTI', 620, 1418, pal.labelMuted, 0, 30);
  drawGroundLabel(canvas, font, 'STR. HENRI COANDĂ', 1290, 1322, pal.labelMuted, 0, 14);
  drawGroundLabel(canvas, font, 'MAREA NEAGRĂ', 1590, 760, pal.labelMuted, -Math.PI / 2, 34);

  return recorder.finishRecordingAsPicture();
}
