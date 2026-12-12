// Heatmap-ul pe sol (spec. §05): gradienți radiali translucizi per zonă,
// culoarea și raza depind de ocuparea relativă la capacitate.
// Picture-ul se regenerează pe UI thread doar când se schimbă ora simulată
// (animată lin cu withTiming → tranziții interpolate, fără salturi).
// E desenat SUB copaci/clădiri și decupat la zona pietonală (nu peste mare).
import { Skia, TileMode } from '@shopify/react-native-skia';
import { WORLD } from '../constants';
import { WALKABLE } from '../data/geometry';
import { ZONE_SIM, zoneOccupancy } from '../sim/crowd';
import { heatRGB } from '../logic/levels';

export function buildWalkableClip() {
  const b = Skia.PathBuilder.Make();
  WALKABLE.forEach((poly) => {
    b.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) b.lineTo(poly[i][0], poly[i][1]);
    b.close();
  });
  return b.build();
}

export function buildHeatPicture(t, mode, intensity) {
  'worklet';
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(
    Skia.XYWHRect(WORLD.minX, WORLD.minY, WORLD.maxX - WORLD.minX, WORLD.maxY - WORLD.minY)
  );
  const paint = Skia.Paint();
  paint.setAntiAlias(true);

  for (let i = 0; i < ZONE_SIM.length; i++) {
    const z = ZONE_SIM[i];
    const occ = zoneOccupancy(i, t, mode);
    let r;
    let g;
    let b;
    let a;
    let radius;
    if (occ < 0) {
      // fără date: gri discret
      r = 138;
      g = 132;
      b = 148;
      a = 0.28;
      radius = z.r * 0.9;
    } else {
      const c = heatRGB(occ);
      r = c[0];
      g = c[1];
      b = c[2];
      a = (0.16 + 0.56 * occ) * intensity;
      radius = z.r * (0.78 + 0.42 * occ);
    }
    const rgb = `${Math.round(r)},${Math.round(g)},${Math.round(b)}`;
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: z.x, y: z.y },
        radius,
        [
          Skia.Color(`rgba(${rgb},${a})`),
          Skia.Color(`rgba(${rgb},${a * 0.62})`),
          Skia.Color(`rgba(${rgb},0)`),
        ],
        [0, 0.5, 1],
        TileMode.Clamp
      )
    );
    canvas.drawCircle(z.x, z.y, radius, paint);
  }
  return recorder.finishRecordingAsPicture();
}
