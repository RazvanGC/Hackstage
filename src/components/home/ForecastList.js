<<<<<<< Updated upstream
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react-native';
import { crowdNow, pct } from '../../data/mock';
import { colors, fonts, heatColor, radius, space } from '../../theme';

// "Wait times" style list: crowd now vs. ML forecast in 30 min.
export default function ForecastList({ areas, onPressArea }) {
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={[styles.head, { flex: 1 }]}>Zonă</Text>
        <Text style={[styles.head, styles.col]}>Acum</Text>
        <Text style={[styles.head, styles.colWide]}>În 30 min</Text>
      </View>

      {areas.map((a, i) => {
        const now = crowdNow(a);
        const next = a.forecast[30];
        const diff = next - now;
        const Trend = Math.abs(diff) < 0.03 ? Minus : diff > 0 ? TrendingUp : TrendingDown;
        return (
          <Pressable
            key={a.id}
            onPress={() => onPressArea?.(a)}
            style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { opacity: 0.7 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{a.name}</Text>
              <Text style={styles.meta}>
                {a.genre} · {a.vibe}
              </Text>
            </View>
            <Text style={[styles.now, styles.col]}>{pct(now)}</Text>
            <View style={[styles.colWide, styles.nextWrap]}>
              <View style={[styles.nextPill, { backgroundColor: heatColor(next) }]}>
                <Trend size={13} color={colors.onAccent} strokeWidth={2.5} />
                <Text style={styles.nextText}>{pct(next)}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm },
  head: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.textFaint, textTransform: 'uppercase', letterSpacing: 0.6 },
  col: { width: 56, textAlign: 'right' },
  colWide: { width: 92, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md + 2 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  now: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
  nextWrap: { alignItems: 'flex-end' },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  nextText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.onAccent },
});
=======
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Minus, TrendingDown, TrendingUp } from 'lucide-react-native';
import { crowdNow, pct } from '../../data/mock';
import { colors, fonts, heatColor, radius, space } from '../../theme';

// "Wait times" style list: crowd now vs. ML forecast in 30 min.
export default function ForecastList({ areas, onPressArea }) {
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={[styles.head, { flex: 1 }]}>Zonă</Text>
        <Text style={[styles.head, styles.col]}>Acum</Text>
        <Text style={[styles.head, styles.colWide]}>În 30 min</Text>
      </View>

      {areas.map((a, i) => {
        const now = crowdNow(a);
        const next = a.forecast[30];
        const diff = next - now;
        const Trend = Math.abs(diff) < 0.03 ? Minus : diff > 0 ? TrendingUp : TrendingDown;
        return (
          <Pressable
            key={a.id}
            onPress={() => onPressArea?.(a)}
            style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { opacity: 0.7 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{a.name}</Text>
              <Text style={styles.meta}>
                {a.genre} · {a.vibe}
              </Text>
            </View>
            <Text style={[styles.now, styles.col]}>{pct(now)}</Text>
            <View style={[styles.colWide, styles.nextWrap]}>
              <View style={[styles.nextPill, { backgroundColor: heatColor(next) }]}>
                <Trend size={13} color={colors.onAccent} strokeWidth={2.5} />
                <Text style={styles.nextText}>{pct(next)}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SeeAll({ label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.seeAll} hitSlop={8}>
      <Text style={styles.seeAllText}>{label}</Text>
      <ArrowRight size={16} color={colors.pink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm },
  head: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.textFaint, textTransform: 'uppercase', letterSpacing: 0.6 },
  col: { width: 56, textAlign: 'right' },
  colWide: { width: 92, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md + 2 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  now: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
  nextWrap: { alignItems: 'flex-end' },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  nextText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.onAccent },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seeAllText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.pink },
});
>>>>>>> Stashed changes
