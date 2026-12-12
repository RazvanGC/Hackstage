// Suprapuneri pe sol, în coordonate de lume:
//   - discurile de coadă (Queue Heatmap): mărimea = persoane, culoarea = minute
//   - zonele din fața scenelor (aproape / central / spate / lateral / VIP), colorate după densitate
//   - traseul istoric al zilei (doar cu acord)
//   - zona evidențiată de asistent
// Discurile de coadă sunt un singur SkPicture (reconstruit doar când se schimbă datele).
// Grosimile liniilor sunt împărțite la zoom ca să rămână constante în pixeli.
import { useMemo } from 'react';
import { Circle, DashPathEffect, Group, Path, Picture, Skia, TileMode } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { WORLD } from '../constants';
import { polyPath, smoothPath } from './skiaUtils';

function queuePicture(halos) {
  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(WORLD.minX, WORLD.minY, WORLD.maxX - WORLD.minX, WORLD.maxY - WORLD.minY));
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  halos.forEach((h) => {
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: h.x, y: h.y },
        h.r,
        [Skia.Color(`${h.color}CC`), Skia.Color(`${h.color}55`), Skia.Color(`${h.color}00`)],
        [0, 0.55, 1],
        TileMode.Clamp
      )
    );
    canvas.drawCircle(h.x, h.y, h.r, paint);
  });
  return rec.finishRecordingAsPicture();
}

export default function OverlayLayer({ scene, zoom }) {
  const { queueHalos = [], stageZones = [], historyPath, highlight, layers = {} } = scene || {};
  // cheie stabilă: picture-ul se reconstruiește doar dacă discurile chiar s-au schimbat
  const haloKey = queueHalos.map((h) => `${h.x},${h.y},${Math.round(h.r)},${h.color}`).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const queue = useMemo(() => (queueHalos.length ? queuePicture(queueHalos) : null), [haloKey]);
  const zonePaths = useMemo(() => stageZones.map((z) => ({ ...z, path: polyPath(z.poly) })), [stageZones]);
  const history = useMemo(() => (historyPath && historyPath.length > 1 ? smoothPath(historyPath) : null), [historyPath]);
  const thin = useDerivedValue(() => 2 / zoom.value);
  const histW = useDerivedValue(() => 4 / zoom.value);
  const dash = useDerivedValue(() => [6 / zoom.value, 6 / zoom.value]);

  return (
    <Group>
      {layers.queue && queue && <Picture picture={queue} />}
      {zonePaths.map((z) => (
        <Group key={z.id}>
          <Path path={z.path} color={z.color} opacity={z.picked ? 0.55 : 0.32} />
          <Path path={z.path} color={z.picked ? '#FFFFFF' : z.color} style="stroke" strokeWidth={thin}>
            {z.blocked && <DashPathEffect intervals={dash} />}
          </Path>
        </Group>
      ))}
      {history && (
        <Path path={history} color="#ADE2FF" style="stroke" strokeWidth={histW} strokeCap="round" strokeJoin="round" opacity={0.85}>
          <DashPathEffect intervals={dash} />
        </Path>
      )}
      {highlight && (
        <Group>
          <Circle cx={highlight.x} cy={highlight.y} r={highlight.r} color="#ADE2FF" opacity={0.18} />
          <Circle cx={highlight.x} cy={highlight.y} r={highlight.r} color="#ADE2FF" style="stroke" strokeWidth={thin} />
        </Group>
      )}
    </Group>
  );
}
