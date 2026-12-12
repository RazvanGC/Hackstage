// Heatmap-urile pe sol (spec. 2.0 §4–6). Trei straturi INDEPENDENTE:
//
//   Crowd  – densitatea generală (verde → galben → portocaliu → roșu), relativă la capacitate
//   Party  – muzică / dans / atmosferă (roz–mov), din activitățile Live Pulse
//   Queue  – cozi (inele mici la locația cu coadă, culoarea după minute) — în MapCanvas
//
// Vizibilitate (cerința "heatmap-ul nu e suficient de vizibil"):
//   - gradienți mai opaci, cu nucleu puternic, desenați cu "screen" peste solul închis;
//   - decupați la zona accesibilă MINUS clădiri → fără pete prin clădiri;
//   - contururi discrete pentru zonele aglomerate, desenate DEASUPRA vegetației
//     (heatContoursPicture), ca să nu fie mascate de copaci în 3D;
//   - zonele libere (verde) se diferențiază de cele fără date (gri hașurat).
// Picturile se regenerează pe UI thread doar când se schimbă ora simulată.
import { BlendMode, ClipOp, PaintStyle, PathOp, Skia, TileMode } from '@shopify/react-native-skia';
import { WORLD } from '../constants';
import { BUILDINGS, WALKABLE } from '../data/geometry';
import { ZONE_SIM, zoneOccupancy } from '../sim/crowd';
import { ACTIVITY_SCRIPTS, activityIntensity } from '../sim/livePulse';
import { heatRGB } from '../logic/levels';

function polysPath(polys) {
  const b = Skia.PathBuilder.Make();
  polys.forEach((poly) => {
    b.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) b.lineTo(poly[i][0], poly[i][1]);
    b.close();
  });
  return b.build();
}

// Zona accesibilă fără amprentele clădirilor (scenele, standurile etc. nu se "încălzesc").
export function buildWalkableClip() {
  const walk = polysPath(WALKABLE);
  const blocked = polysPath(BUILDINGS.filter((b) => b.h >= 8 && b.color !== 'town').map((b) => b.poly));
  return Skia.Path.MakeFromOp(walk, blocked, PathOp.Difference) || walk;
}

const RECT = () => {
  'worklet';
  return Skia.XYWHRect(WORLD.minX, WORLD.minY, WORLD.maxX - WORLD.minX, WORLD.maxY - WORLD.minY);
};

function radial(x, y, radius, rgb, a) {
  'worklet';
  return Skia.Shader.MakeRadialGradient(
    { x, y },
    radius,
    [
      Skia.Color(`rgba(${rgb},${Math.min(1, a * 1.15)})`),
      Skia.Color(`rgba(${rgb},${a * 0.75})`),
      Skia.Color(`rgba(${rgb},${a * 0.3})`),
      Skia.Color(`rgba(${rgb},0)`),
    ],
    [0, 0.35, 0.7, 1],
    TileMode.Clamp
  );
}

// ---------- Crowd ----------
export function buildHeatPicture(t, mode) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(RECT());
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setBlendMode(BlendMode.Screen);
  const hatch = Skia.Paint();
  hatch.setAntiAlias(true);
  hatch.setStyle(PaintStyle.Stroke);
  hatch.setStrokeWidth(2.5);
  hatch.setColor(Skia.Color('rgba(170,164,180,0.55)'));

  for (let i = 0; i < ZONE_SIM.length; i++) {
    const z = ZONE_SIM[i];
    const occ = zoneOccupancy(i, t, mode);
    if (occ < 0) {
      // Fără date: disc gri discret + hașură diagonală (nu se confundă cu "liber").
      paint.setShader(radial(z.x, z.y, z.r, '138,132,148', 0.4));
      canvas.drawCircle(z.x, z.y, z.r, paint);
      canvas.save();
      canvas.clipPath(Skia.Path.Circle(z.x, z.y, z.r * 0.75), ClipOp.Intersect, true);
      for (let d = -z.r; d < z.r; d += 12) canvas.drawLine(z.x + d - z.r, z.y + z.r, z.x + d + z.r, z.y - z.r, hatch);
      canvas.restore();
      continue;
    }
    const c = heatRGB(occ);
    const rgb = `${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])}`;
    // zonele libere: verde vizibil, dar mai discret decât cele aglomerate
    const a = 0.32 + 0.6 * occ;
    const radius = z.r * (0.95 + 0.45 * occ);
    paint.setShader(radial(z.x, z.y, radius, rgb, a));
    canvas.drawCircle(z.x, z.y, radius, paint);
  }
  return recorder.finishRecordingAsPicture();
}

// Contururi pentru zonele aglomerate — deasupra vegetației, sub clădiri.
export function buildHeatContoursPicture(t, mode) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(RECT());
  const stroke = Skia.Paint();
  stroke.setAntiAlias(true);
  stroke.setStyle(PaintStyle.Stroke);
  stroke.setStrokeWidth(3);
  stroke.setPathEffect(Skia.PathEffect.MakeDash([10, 7], 0));
  for (let i = 0; i < ZONE_SIM.length; i++) {
    const z = ZONE_SIM[i];
    const occ = zoneOccupancy(i, t, mode);
    if (occ < 0.55) continue;
    const c = heatRGB(occ);
    stroke.setColor(Skia.Color(`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},0.9)`));
    canvas.drawCircle(z.x, z.y, z.r * (0.5 + 0.2 * occ), stroke);
  }
  return recorder.finishRecordingAsPicture();
}

// ---------- Party (Live Pulse) ----------
export function buildPartyPicture(t) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(RECT());
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setBlendMode(BlendMode.Screen);
  for (let i = 0; i < ACTIVITY_SCRIPTS.length; i++) {
    const a = ACTIVITY_SCRIPTS[i];
    const k = activityIntensity(a, t);
    if (k < 0.04) continue;
    const r = 50 + 70 * k + Math.min(60, a.peakPeople / 6) * k;
    // nucleu roz, margine mov — distinct de roșul aglomerației
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: a.x, y: a.y },
        r,
        [
          Skia.Color(`rgba(255,95,180,${0.85 * k})`),
          Skia.Color(`rgba(200,90,255,${0.55 * k})`),
          Skia.Color('rgba(140,70,255,0)'),
        ],
        [0, 0.5, 1],
        TileMode.Clamp
      )
    );
    canvas.drawCircle(a.x, a.y, r, paint);
  }
  return recorder.finishRecordingAsPicture();
}
