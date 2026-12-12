import { useCallback, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import CubeFace from '../../components/story/CubeFace';
import StoryFace from '../../components/story/StoryFace';
import { useStories } from '../../data/hooks';
import { colors } from '../../theme';
import { closeScreen } from '../../lib/nav';

const TURN = { duration: 430, easing: Easing.bezier(0.3, 0.05, 0.2, 1) }; // de la un story la altul
const SNAP = { duration: 260, easing: Easing.out(Easing.cubic) }; // după ce ridici degetul

// Story-uri ca pe Instagram: fiecare loc (scenă, bar, restaurant) și contul oficial Nibiru au
// story-ul lor (StoryFace). Între două locuri ecranul se întoarce ca un cub (CubeFace):
// automat după ultima postare, la atingere pe margine sau glisând cu degetul. După ultimul
// loc, ecranul se închide. Ordinea e cea a bulelor de pe Acasă, înghețată la deschidere
// (un story văzut se mută la coadă pe Acasă, dar nu și aici, în timp ce te uiți).
export default function StageStories() {
  const { id } = useLocalSearchParams();
  const stories = useStories();
  const { width } = useWindowDimensions();

  const [order] = useState(() => {
    const ids = stories.map((story) => story.id);
    return ids.includes(id) ? ids : [String(id)]; // un loc fără bulă pe Acasă: doar story-ul lui
  });
  const [current, setCurrent] = useState(() => Math.max(0, order.indexOf(String(id))));
  const [turning, setTurning] = useState(false); // cubul e în mișcare (deget sau animație)
  const pos = useSharedValue(current); // poziția în `order`; fracționară cât se întoarce cubul
  const start = useSharedValue(0);
  const closing = useRef(false);
  const last = order.length - 1;

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    closeScreen();
  }, []);

  // Cubul s-a oprit pe `target`: de aici pornește story-ul lui.
  const settle = (target) => {
    setTurning(false);
    if (target === current) return;
    setCurrent(target);
    router.setParams({ id: order[target] }); // adresa rămâne a story-ului din față
  };

  // dir: +1 următorul loc, −1 cel dinainte. false = nu există (primul story).
  const turn = (dir) => {
    const target = current + dir;
    if (target < 0) return false;
    if (target > last) {
      close();
      return true;
    }
    setTurning(true);
    pos.set(
      withTiming(target, TURN, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(settle, target);
      })
    );
    return true;
  };

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-22, 22],
    onActivate: () => {
      'worklet';
      start.set(pos.value);
      scheduleOnRN(setTurning, true);
    },
    onUpdate: (e) => {
      'worklet';
      const base = Math.round(start.value);
      let next = start.value - e.translationX / width;
      next = Math.max(base - 1, Math.min(base + 1, next)); // cel mult un loc pe glisare
      if (next < 0) next *= 0.3; // rezistență la capete
      if (next > last) next = last + (next - last) * 0.3;
      pos.set(next);
    },
    onDeactivate: (e) => {
      'worklet';
      const base = Math.round(start.value);
      const moved = pos.value - base;
      const speed = -e.velocityX / width; // locuri pe secundă
      let target = base;
      if (moved > 0.3 || (moved > 0.04 && speed > 0.9)) target = base + 1;
      else if (moved < -0.3 || (moved < -0.04 && speed < -0.9)) target = base - 1;
      if (target > last) {
        // după ultimul loc: închide
        if (moved > 0.12) scheduleOnRN(close);
        target = last;
      }
      if (target < 0) target = 0;
      pos.set(
        withTiming(target, SNAP, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(settle, target);
        })
      );
    },
  });

  // Fața din față și vecinele ei (montate, în pauză: se văd când se întoarce cubul).
  const faces = [current - 1, current, current + 1].filter((i) => i >= 0 && i <= last);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={styles.screen}>
        {faces.map((i) => (
          <CubeFace key={order[i]} index={i} pos={pos} width={width} active={i === current}>
            <StoryFace
              storyId={order[i]}
              story={stories.find((story) => story.id === order[i])}
              width={width}
              active={i === current}
              paused={turning}
              onNext={() => turn(1)}
              onPrev={() => turn(-1)}
              onClose={close}
            />
          </CubeFace>
        ))}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
});
