// Small pieces shared by the organizer panel (src/app/organizer.js).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { level } from '../../organizer/panel';
import { colors, fonts, radius, space } from '../../theme';

export const LEVEL_COLOR = { low: colors.occupancyLow, medium: colors.occupancyMedium, high: colors.occupancyHigh };
export const levelColor = (crowd) => LEVEL_COLOR[level(crowd)];

export const pct = (c) => `${Math.round(c * 100)}%`;
// 4350 → '4.350'
export const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function Card({ title, right = null, children, style = undefined }) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

// Pill tabs: [{ id, label }].
export function Segmented({ items, value, onChange, small = false }) {
  return (
    <View style={styles.segmented}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            onPress={() => onChange(it.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.segment, small && styles.segmentSmall, on && (it.danger ? styles.segmentDanger : styles.segmentOn)]}
          >
            <Text
              style={[
                styles.segmentText,
                small && styles.segmentTextSmall,
                on && (it.danger ? styles.segmentTextDanger : styles.segmentTextOn),
              ]}
            >
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Tag({ children, tone = 'muted' }) {
  return (
    <View style={[styles.tag, tone === 'pink' && styles.tagPink, tone === 'blue' && styles.tagBlue]}>
      <Text style={[styles.tagText, tone === 'pink' && styles.tagTextPink, tone === 'blue' && styles.tagTextBlue]}>
        {children}
      </Text>
    </View>
  );
}

export function Dot({ color, size = 8 }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.xl - 4,
    gap: space.lg,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: 30 },
  title: { fontFamily: fonts.extrabold, fontSize: 18, letterSpacing: -0.3, color: colors.text },

  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 3,
  },
  segment: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  segmentSmall: { paddingHorizontal: 10, paddingVertical: 4 },
  segmentOn: { backgroundColor: colors.pink },
  segmentDanger: { backgroundColor: colors.occupancyHigh },
  segmentText: { fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted },
  segmentTextSmall: { fontSize: 12 },
  segmentTextOn: { color: colors.onAccent },
  segmentTextDanger: { color: colors.text },

  tag: { backgroundColor: colors.surfaceRaised, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  tagPink: { backgroundColor: colors.pinkDim },
  tagBlue: { backgroundColor: colors.blueDim },
  tagText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted },
  tagTextPink: { color: colors.pink },
  tagTextBlue: { color: colors.blue },
});
