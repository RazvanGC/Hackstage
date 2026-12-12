// Traseul (spec. §08): linie elegantă cu glow + liniuțe care "curg" discret
// spre destinație. Desenat pe sol, în coordonate de lume; grosimile sunt
// împărțite la zoom ca linia să aibă aceeași lățime în pixeli la orice zoom.
import { useMemo } from 'react';
import { BlurMask, DashPathEffect, Group, Path } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { smoothPath } from './skiaUtils';

export default function RouteLayer({ route, zoom, clock, color = '#FF5FB4' }) {
  const path = useMemo(() => (route ? smoothPath(route.points) : null), [route]);
  const glowW = useDerivedValue(() => 16 / zoom.value);
  const casingW = useDerivedValue(() => 9 / zoom.value);
  const lineW = useDerivedValue(() => 5.5 / zoom.value);
  const dashW = useDerivedValue(() => 2 / zoom.value);
  const intervals = useDerivedValue(() => [7 / zoom.value, 11 / zoom.value]);
  const phase = useDerivedValue(() => -(clock.value * 36) / zoom.value);

  if (!path) return null;
  return (
    <Group>
      <Path path={path} color={color} style="stroke" strokeWidth={glowW} strokeCap="round" strokeJoin="round" opacity={0.35}>
        <BlurMask blur={6} style="normal" respectCTM={false} />
      </Path>
      <Path path={path} color="#1A1226" style="stroke" strokeWidth={casingW} strokeCap="round" strokeJoin="round" opacity={0.6} />
      <Path path={path} color={color} style="stroke" strokeWidth={lineW} strokeCap="round" strokeJoin="round" />
      <Path path={path} color="#FFFFFF" style="stroke" strokeWidth={dashW} strokeCap="round" opacity={0.9}>
        <DashPathEffect intervals={intervals} phase={phase} />
      </Path>
    </Group>
  );
}
