// Bottom sheet generic (spec. §07): se deschide peste hartă fără să o ascundă.
// Două poziții (peek / extins) + închidere prin glisare în jos.
// Glisarea e pe zona de sus (mâner + header); conținutul se derulează normal.
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../../theme';

const SPRING = { damping: 22, stiffness: 220, mass: 0.9 };

export default function BottomSheet({ open, onClose, peek = 0.48, header, children, footer, sheetKey }) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const fullH = height - insets.top - 12;
  const peekY = fullH - height * peek;
  const y = useSharedValue(fullH);
  const start = useSharedValue(0);
  // În peek, partea de jos a foii e sub ecran: adăugăm spațiu ca tot conținutul să fie derulabil.
  const [expandedFor, setExpandedFor] = useState(null);
  const openKey = open ? String(sheetKey ?? 'open') : null;
  const expanded = openKey != null && expandedFor === openKey;
  const markExpanded = (on) => setExpandedFor(on ? openKey : null);

  useEffect(() => {
    y.set(open ? withSpring(peekY, SPRING) : withTiming(fullH, { duration: 220 }));
  }, [open, peekY, fullH, y, sheetKey]);

  const pan = usePanGesture({
    minDistance: 4,
    onActivate: () => {
      'worklet';
      start.set(y.value);
    },
    onUpdate: (e) => {
      'worklet';
      const next = start.value + e.translationY;
      y.set(next < 0 ? next * 0.25 : next); // rezistență peste poziția maximă
    },
    onDeactivate: (e) => {
      'worklet';
      const projected = y.value + e.velocityY * 0.18;
      if (projected > peekY + (fullH - peekY) * 0.45) {
        y.set(withTiming(fullH, { duration: 200 }));
        if (onClose) scheduleOnRN(onClose);
      } else if (projected < peekY * 0.55) {
        y.set(withSpring(0, SPRING));
        scheduleOnRN(markExpanded, true);
      } else {
        y.set(withSpring(peekY, SPRING));
        scheduleOnRN(markExpanded, false);
      }
    },
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      style={[styles.sheet, { height: fullH, paddingBottom: insets.bottom }, style]}
    >
      <GestureDetector gesture={pan}>
        <View style={styles.grab}>
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>
          {header}
        </View>
      </GestureDetector>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, !expanded && { paddingBottom: 140 + peekY }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0E0E10',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 24,
  },
  grab: Platform.OS === 'web' ? { userSelect: 'none', cursor: 'grab' } : {},
  handleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 6 },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 140 },
});
