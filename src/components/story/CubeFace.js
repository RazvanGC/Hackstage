// O față a „cubului” dintre două story-uri (tranziția de la Instagram).
//
// `pos` e poziția curentă în lista de story-uri (shared value, fracționară în timpul
// tranziției), `index` e locul acestei fețe. p = index − pos: 0 = în față, −1 = ieșită
// spre stânga, +1 = urmează din dreapta. Fața se rotește în jurul muchiei comune cu
// vecina ei (dreapta când pleacă, stânga când vine), cu perspectivă, ca pereții unui cub.
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

const PERSPECTIVE = 950;

export default function CubeFace({ index, pos, width, active, children }) {
  const face = useAnimatedStyle(() => {
    const raw = index - pos.value;
    const p = Math.max(-1, Math.min(1, raw));
    // muchia în jurul căreia se rotește: dreapta pentru fața care pleacă, stânga pentru cea care vine
    const pivot = p <= 0 ? width / 2 : -width / 2;
    return {
      opacity: Math.abs(raw) >= 0.999 ? 0 : 1,
      transform: [
        { perspective: PERSPECTIVE },
        { translateX: p * width },
        { translateX: pivot },
        { rotateY: `${p * 90}deg` },
        { translateX: -pivot },
      ],
    };
  });
  // fața care se întoarce se întunecă puțin: dă adâncime
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(0.55, Math.abs(index - pos.value) * 0.55) }));

  return (
    <Animated.View pointerEvents={active ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, styles.face, face]}>
      {children}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, shade]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { backgroundColor: '#000', overflow: 'hidden', backfaceVisibility: 'hidden' },
  shade: { backgroundColor: '#000' },
});
