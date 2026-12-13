import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fonts, heatColor } from '../../theme';

// Ring that fills with the crowd (0–1), the percentage in the middle. Colour: blue (calm) → pink (packed).
export default function Gauge({ value, size = 52, stroke = 5 }) {
  const known = Number.isFinite(value);
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const fill = known ? Math.max(0.02, Math.min(1, value)) : 0;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        {known && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={heatColor(value)}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${length * fill} ${length}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            fill="none"
          />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={[styles.value, { fontSize: size * 0.27 }]}>{known ? Math.round(value * 100) : '—'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: fonts.extrabold, color: colors.text, fontVariant: ['tabular-nums'] },
});
