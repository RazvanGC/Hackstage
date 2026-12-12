// Stratul de bază (teren, alei, decor plat, umbre), înregistrat O SINGURĂ DATĂ
// ca SkPicture. La fiecare cadru GPU-ul doar re-aplică matricea camerei peste el,
// deci pan/zoom/rotate costă practic zero pe JS.
//
// Ordinea straturilor (de jos în sus): sol exterior → camping/parcări/drumuri → calea
// ferată → plaja → complexul → marea → piațete, terase, peluze, alei (poligoanele
// oficiale) → perimetrele (arena, grădina de bere, Hype Play) → terenuri și pista →
// logo / roată → umbre → tiroliană → etichete pe sol.
import { BlurStyle, Skia, TileMode } from '@shopify/react-native-skia';
import { BUILDINGS, DECOR, PALMS, TERRAIN, TREES } from '../data/geometry';
import { WORLD } from '../constants';
import { addPoly, fillPaint, polyPath, smoothPath, strokePaint, worldRect } from './skiaUtils';
import { obb } from '../data/shapes';

const SHADOW = { x: 0.45, y: 0.55 }; // direcția umbrei (soare din nord-vest), per unitate de înălțime

function polysPath(polys) {
  const path = Skia.PathBuilder.Make();
  polys.forEach((poly) => poly && poly.length > 2 && addPoly(path, poly));
  return path.build();
}

function drawGroundLabel(canvas, font, text, x, y, color, angle = 0, size = 30) {
  if (!font) return;
  canvas.save();
  canvas.translate(x, y);
  if (angle) canvas.rotate((angle * 180) / Math.PI, 0, 0);
  const scale = size / font.getSize();
  canvas.scale(scale, scale);
  const width = font.measureText(text).width;
  canvas.drawText(text, -width / 2, 0, fillPaint(color), font);
  canvas.restore();
}

// x-ul țărmului la o anumită înălțime y (interpolare pe polilinia N→S).
function coastXAt(coast, y) {
  for (let i = 0; i < coast.length - 1; i++) {
    const [x1, y1] = coast[i];
    const [x2, y2] = coast[i + 1];
    if ((y >= y1 && y <= y2) || (y >= y2 && y <= y1)) return x1 + ((x2 - x1) * (y - y1)) / (y2 - y1 || 1);
  }
  return null;
}

export function buildBasePicture(pal, font) {
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(worldRect(WORLD));

  // 1. Sol exterior + context (camping, parcări, stația de autobuz, drumuri)
  canvas.drawRect(worldRect(WORLD), fillPaint(pal.land));
  if (TERRAIN.camping) canvas.drawPath(polyPath(TERRAIN.camping), fillPaint(pal.camping));
  canvas.drawPath(polysPath(TERRAIN.parking), fillPaint(pal.parking));
  if (TERRAIN.busStation) canvas.drawPath(polyPath(TERRAIN.busStation), fillPaint(pal.parking));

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

  // Calea ferată (OSM): terasament, traverse, două șine
  const rail = polyPath(DECOR.railLine, false);
  canvas.drawPath(rail, strokePaint(pal.rail, 18, { cap: 'butt' }));
  const sleepers = strokePaint(pal.railLine, 14, { cap: 'butt', alpha: 0.35 });
  sleepers.setPathEffect(Skia.PathEffect.MakeDash([2, 8], 0));
  canvas.drawPath(rail, sleepers);
  canvas.drawPath(rail, strokePaint(pal.railLine, 9.6, { cap: 'butt' }));
  canvas.drawPath(rail, strokePaint(pal.rail, 6.4, { cap: 'butt' }));

  // 2. Plaja, complexul, marea
  canvas.drawPath(polysPath(TERRAIN.beach), fillPaint(pal.beach));
  canvas.drawPath(polyPath(TERRAIN.complex), fillPaint(pal.complex));
  canvas.drawPath(polyPath(TERRAIN.complex), strokePaint(pal.venueEdge, 3, { alpha: 0.35 }));

  const sea = polyPath(TERRAIN.sea);
  canvas.drawPath(sea, fillPaint(pal.sea));
  const coastXs = TERRAIN.sea.filter(([, y]) => y >= WORLD.minY && y <= WORLD.maxY).map(([x]) => x);
  const coastX = Math.min(...coastXs);
  const seaDepth = fillPaint(pal.seaDeep);
  seaDepth.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: coastX, y: 0 },
      { x: coastX + 320, y: 0 },
      [Skia.Color(pal.sea), Skia.Color(pal.seaDeep)],
      null,
      TileMode.Clamp
    )
  );
  canvas.drawPath(sea, seaDepth);
  const coast = TERRAIN.sea.slice(0, -2);
  const wave = strokePaint(pal.wave, 2.5);
  for (let y = WORLD.minY + 20; y < WORLD.maxY; y += 64) {
    const cx = coastXAt(coast, y);
    if (cx === null) continue;
    for (let k = 0; k < 3; k++) {
      const x = cx + 50 + k * 56 + ((Math.round(y / 64) % 2) * 26);
      if (x > WORLD.maxX - 36) continue;
      const p = Skia.PathBuilder.Make();
      p.moveTo(x, y);
      p.quadTo(x + 9, y - 6, x + 18, y);
      p.quadTo(x + 27, y + 6, x + 36, y);
      canvas.drawPath(p.build(), wave);
    }
  }
  // Linia spumei pe țărm
  canvas.drawPath(polyPath(coast, false), strokePaint('#FFFFFF', 3, { alpha: 0.14 }));

  // 3. Suprafețele oficiale: piațete/beton, terase, peluze, alei, nisip
  const plazas = polysPath(TERRAIN.plazas);
  canvas.drawPath(plazas, fillPaint(pal.plaza));
  canvas.drawPath(plazas, strokePaint(pal.plazaLine, 1.5));

  canvas.drawPath(polysPath(TERRAIN.terraces), fillPaint(pal.terrace));

  const lawns = polysPath(TERRAIN.lawns);
  canvas.drawPath(lawns, fillPaint(pal.lawn));
  canvas.drawPath(lawns, strokePaint(pal.lawnEdge, 2));

  const paths = polysPath(TERRAIN.paths);
  canvas.drawPath(paths, fillPaint(pal.alley));
  canvas.drawPath(paths, strokePaint(pal.alleyEdge, 1.6));

  canvas.drawPath(polysPath(TERRAIN.sand), fillPaint(pal.sandGround));

  // Perimetrele (arena, grădina de bere, Hype Play): podea luminată + contur roz punctat
  TERRAIN.venues.forEach((v) => {
    const p = polyPath(v.poly);
    canvas.drawPath(p, fillPaint(pal.venueFloor));
    const edge = strokePaint(pal.venueEdge, 2.4, { alpha: 0.75 });
    edge.setPathEffect(Skia.PathEffect.MakeDash([10, 7], 0));
    canvas.drawPath(p, edge);
  });

  // Terenuri de sport (marcaje pe axele dreptunghiului orientat) și pista mașinuțelor
  TERRAIN.courts.forEach((c) => {
    canvas.drawPath(polyPath(c.poly), fillPaint(pal[c.color]));
    if (!c.lines) return;
    const o = obb(c.poly);
    const line = strokePaint(pal.courtLine, 1.5, { cap: 'butt' });
    canvas.save();
    canvas.translate(o.x, o.y);
    canvas.rotate((o.angle * 180) / Math.PI, 0, 0);
    canvas.drawRect(Skia.XYWHRect(-o.L / 2 + 3, -o.W / 2 + 3, o.L - 6, o.W - 6), line);
    canvas.drawLine(0, -o.W / 2 + 3, 0, o.W / 2 - 3, line);
    canvas.drawCircle(0, 0, Math.min(o.W, o.L) * 0.14, line);
    canvas.restore();
  });
  TERRAIN.track.forEach((poly) => {
    canvas.drawPath(polyPath(poly), fillPaint(pal.track));
    const lane = strokePaint(pal.courtLine, 1.2, { alpha: 0.6 });
    lane.setPathEffect(Skia.PathEffect.MakeDash([6, 6], 0));
    const o = obb(poly);
    canvas.save();
    canvas.translate(o.x, o.y);
    canvas.rotate((o.angle * 180) / Math.PI, 0, 0);
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(-o.L / 2 + 6, -o.W / 2 + 6, o.L - 12, o.W - 12), 8, 8), lane);
    canvas.restore();
  });

  // Logo-ul din arena + roata panoramică văzută de sus
  const logo = DECOR.arenaLogo;
  canvas.drawCircle(logo.x, logo.y, logo.r, strokePaint(pal.roofs.pink, 3.5, { alpha: 0.5 }));
  canvas.drawCircle(logo.x, logo.y, logo.r * 0.55, strokePaint(pal.roofs.pink, 2.5, { alpha: 0.35 }));
  canvas.drawCircle(logo.x, logo.y, 5, fillPaint(pal.roofs.pink, 0.6));

  const fw = DECOR.ferrisWheel;
  const spoke = strokePaint(pal.roofs.pink, 2, { alpha: 0.9 });
  canvas.drawCircle(fw.x, fw.y, fw.r, strokePaint(pal.roofs.magenta, 4));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    canvas.drawLine(fw.x, fw.y, fw.x + Math.cos(a) * fw.r, fw.y + Math.sin(a) * fw.r, spoke);
    canvas.drawCircle(fw.x + Math.cos(a) * fw.r, fw.y + Math.sin(a) * fw.r, 3.5, fillPaint(pal.roofs.lilac));
  }

  // 4. Umbre (statice: soarele nu se mișcă odată cu camera)
  const shadowPaint = fillPaint(pal.buildingShadow);
  shadowPaint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 3, true));
  const shadows = Skia.PathBuilder.Make();
  BUILDINGS.forEach((b) => {
    const k = Math.min(b.h, 30);
    addPoly(shadows, b.poly, k * SHADOW.x, k * SHADOW.y);
  });
  canvas.drawPath(shadows.build(), shadowPaint);

  const treeShadow = fillPaint(pal.treeShadow);
  treeShadow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 3, true));
  const tShadows = Skia.PathBuilder.Make();
  [...TREES, ...PALMS].forEach((t) => tShadows.addCircle(t.x + 4, t.y + 5, t.r * 0.9));
  canvas.drawPath(tShadows.build(), treeShadow);

  // Tiroliana (cablu între turnurile Lidl)
  const [z1, z2] = DECOR.zipline;
  canvas.drawLine(z1[0], z1[1], z2[0], z2[1], strokePaint(pal.label, 1.5, { alpha: 0.55 }));

  // 5. Etichete "pictate" pe sol
  DECOR.groundLabels.forEach((l) => drawGroundLabel(canvas, font, l.text, l.x, l.y, pal.labelMuted, l.angle || 0, l.size));

  return recorder.finishRecordingAsPicture();
}
