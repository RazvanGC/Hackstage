// Controalele din dreapta: busolă (se rotește cu harta; tap = nord), zoom ± și
// centrare pe poziția ta.
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { LocateFixed, Minus, Plus } from 'lucide-react-native';
import { colors } from '../../../theme';
import { glass, RoundButton } from './kit';

export default function MapControls({ rot, onNorth, onZoomIn, onZoomOut, onLocate, style }) {
  const compass = useAnimatedStyle(() => ({ transform: [{ rotate: `${-rot.value}rad` }] }));
  return (
    <View pointerEvents="box-none" style={[styles.col, style]}>
      <RoundButton onPress={onNorth} label="Orientează spre nord">
        <Animated.View style={[styles.needle, compass]}>
          <View style={styles.north} />
          <View style={styles.south} />
        </Animated.View>
      </RoundButton>
      <View style={[styles.zoom, glass]}>
        <RoundButton onPress={onZoomIn} label="Mărește" style={styles.zoomBtn}>
          <Plus size={20} color={colors.text} />
        </RoundButton>
        <View style={styles.sep} />
        <RoundButton onPress={onZoomOut} label="Micșorează" style={styles.zoomBtn}>
          <Minus size={20} color={colors.text} />
        </RoundButton>
      </View>
      <RoundButton onPress={onLocate} label="Centrează pe mine">
        <LocateFixed size={19} color={colors.blue} />
      </RoundButton>
    </View>
  );
}

const styles = StyleSheet.create({
  col: { position: 'absolute', right: 16, gap: 10, alignItems: 'center' },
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
  zoom: { borderRadius: 22, overflow: 'hidden' },
  zoomBtn: { backgroundColor: 'transparent', borderWidth: 0 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: 10 },
});
