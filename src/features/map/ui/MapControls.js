// Coloana de controale din dreapta (o singură coloană, ușor de atins cu degetul mare):
//   busola (tap = nord) · 3D/2D · heatmap pornit/oprit · centrare pe tine
// Zoom-ul se face cu pinch (și rotița pe web) — butoanele ± doar aglomerau harta.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Flame, LocateFixed } from 'lucide-react-native';
import { colors, fonts } from '../../../theme';
import { glass } from './kit';

function ControlButton({ onPress, onLongPress, label, active, children }) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      hitSlop={6}
      style={({ pressed }) => [styles.btn, glass, active && styles.btnActive, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

export default function MapControls({ rot, viewMode, onToggleView, heatOn, onToggleHeat, onHeatLongPress, onNorth, onLocate, style }) {
  const compass = useAnimatedStyle(() => ({ transform: [{ rotate: `${-rot.value}rad` }] }));
  return (
    <View pointerEvents="box-none" style={[styles.col, style]}>
      <ControlButton onPress={onNorth} label="Orientează spre nord">
        <Animated.View style={[styles.needle, compass]}>
          <View style={styles.north} />
          <View style={styles.south} />
        </Animated.View>
      </ControlButton>
      <ControlButton onPress={onToggleView} label={viewMode === '3d' ? 'Treci la 2D' : 'Treci la 3D'}>
        <Text style={styles.viewText}>{viewMode === '3d' ? '2D' : '3D'}</Text>
      </ControlButton>
      <ControlButton
        onPress={onToggleHeat}
        onLongPress={onHeatLongPress}
        label={heatOn ? 'Ascunde heatmap-ul' : 'Arată heatmap-ul'}
        active={heatOn}
      >
        <Flame size={19} color={heatOn ? colors.onAccent : colors.text} fill={heatOn ? colors.onAccent : 'transparent'} />
      </ControlButton>
      <ControlButton onPress={onLocate} label="Centrează pe mine">
        <LocateFixed size={19} color={colors.blue} />
      </ControlButton>
    </View>
  );
}

const styles = StyleSheet.create({
  col: { position: 'absolute', right: 14, gap: 10, alignItems: 'center' },
  btn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(17,17,17,0.94)' },
  btnActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  pressed: { opacity: 0.75, transform: [{ scale: 0.95 }] },
  viewText: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.text, letterSpacing: 0.4 },
  needle: { alignItems: 'center' },
  north: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 11,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colors.pink,
  },
  south: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 11,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#6B6B6B',
  },
});
