// Fundalul în spațiul ecranului: cer cosmic (gradient + stele + planetă roz),
// în spiritul aplicației NIBIRU. Static — nu depinde de cameră, deci e ieftin.
import { useMemo } from 'react';
import { Circle, Group, LinearGradient, Points, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';

function stars(count, seed) {
  let a = seed;
  const rand = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  return Array.from({ length: count }, () => vec(rand(), rand()));
}

const STARS_SMALL = stars(90, 11);
const STARS_BIG = stars(24, 29);

export default function SkyBackground({ sv, palette }) {
  const size = useDerivedValue(() => ({ w: sv.w.value, h: sv.h.value }));
  const rect = useDerivedValue(() => ({ x: 0, y: 0, width: size.value.w, height: size.value.h }));
  const end = useDerivedValue(() => vec(0, size.value.h));
  const small = useDerivedValue(() => STARS_SMALL.map((p) => vec(p.x * size.value.w, p.y * size.value.h * 0.7)));
  const big = useDerivedValue(() => STARS_BIG.map((p) => vec(p.x * size.value.w, p.y * size.value.h * 0.6)));
  const moonC = useDerivedValue(() => vec(size.value.w * 0.86, size.value.h * 0.11));
  const night = palette.background === '#0B0713';
  const colors = useMemo(
    () => (night ? ['#1A0F2E', '#0B0713', '#120A20'] : ['#BFE3F5', '#DCEFE6', '#CFE8D8']),
    [night]
  );

  return (
    <Group>
      <Rect rect={rect}>
        <LinearGradient start={vec(0, 0)} end={end} colors={colors} />
      </Rect>
      {night && (
        <>
          <Points points={small} mode="points" color="rgba(255,255,255,0.35)" strokeWidth={1.5} strokeCap="round" />
          <Points points={big} mode="points" color="rgba(255,200,235,0.6)" strokeWidth={2.5} strokeCap="round" />
          <Circle c={moonC} r={70}>
            <RadialGradient c={moonC} r={70} colors={['rgba(255,160,209,0.55)', 'rgba(255,95,180,0.0)']} />
          </Circle>
          <Circle c={moonC} r={34}>
            <RadialGradient c={moonC} r={34} colors={['#FFC2E2', '#E0569F']} />
          </Circle>
        </>
      )}
    </Group>
  );
}
