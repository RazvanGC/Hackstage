import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Footprints, Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react-native';
import { crowdNow, pct } from '../../data/mock';
import { colors, fonts, radius, space } from '../../theme';

const INK = colors.onAccent;
const INK_SOFT = 'rgba(26,26,26,0.62)';

// Personal pick from the ML model, styled like the site's solid pink / blue cards.
export default function RecommendationCard({ rec, tone = 'pink', onPress }) {
  const { area, match } = rec;
  const accent = tone === 'pink' ? colors.pink : colors.blue;
  const now = crowdNow(area);
  const next = area.forecast[30];
  const diff = next - now;
  const Trend = Math.abs(diff) < 0.03 ? Minus : diff > 0 ? TrendingUp : TrendingDown;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: accent }, pressed && { opacity: 0.88 }]}
    >
      <View style={styles.top}>
        <View style={styles.match}>
          <Sparkles size={11} color={accent} strokeWidth={2.5} />
          <Text style={[styles.matchText, { color: accent }]}>{pct(match)}</Text>
        </View>
        <View style={styles.walk}>
          <Footprints size={13} color={INK} />
          <Text style={styles.walkText}>{area.walkMin} min</Text>
        </View>
      </View>

      <Text style={styles.name} numberOfLines={1}>{area.name}</Text>
      <Text style={styles.meta}>
        {area.genre} · {area.vibe}
      </Text>

      <View style={styles.bottom}>
        <View>
          <Text style={styles.statLabel}>Acum</Text>
          <Text style={styles.stat}>{pct(now)}</Text>
        </View>
        <View>
          <Text style={styles.statLabel}>În 30 min</Text>
          <View style={styles.statRow}>
            <Trend size={15} color={INK} strokeWidth={2.5} />
            <Text style={styles.stat}>{pct(next)}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 232,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: INK,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  matchText: { fontFamily: fonts.bold, fontSize: 12 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  walkText: { fontFamily: fonts.semibold, fontSize: 12.5, color: INK },
  name: { fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: -0.4, color: INK, marginTop: space.md },
  meta: { fontFamily: fonts.semibold, fontSize: 13, color: INK_SOFT, marginTop: 1 },
  bottom: {
    flexDirection: 'row',
    gap: space.xl,
    marginTop: space.md,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(26,26,26,0.14)',
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, color: INK_SOFT },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stat: { fontFamily: fonts.extrabold, fontSize: 17, color: INK, marginTop: 1 },
});
