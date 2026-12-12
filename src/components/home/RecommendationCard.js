import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Footprints, Sparkles } from 'lucide-react-native';
import { crowdNow, pct } from '../../data/mock';
import { colors, fonts, radius, space } from '../../theme';

// Personal pick from the ML model. Styled like the site's "Alegi ziua" / "Any-Day" cards.
export default function RecommendationCard({ rec, tone = 'pink', onPress }) {
  const { area, match, reason } = rec;
  const accent = tone === 'pink' ? colors.pink : colors.blue;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: accent }, pressed && { opacity: 0.88 }]}
    >
      <View style={styles.top}>
        <View style={styles.match}>
          <Sparkles size={12} color={accent} />
          <Text style={[styles.matchText, { color: accent }]}>{pct(match)} pentru tine</Text>
        </View>
        <View style={styles.walk}>
          <Footprints size={13} color={colors.onAccent} />
          <Text style={styles.walkText}>{area.walkMin} min</Text>
        </View>
      </View>

      <Text style={styles.name}>{area.name}</Text>
      <Text style={styles.meta}>
        {area.genre} · {area.vibe} {area.vibeEmoji}
      </Text>
      <Text style={styles.reason} numberOfLines={2}>{reason}</Text>

      <View style={styles.bottom}>
        <View>
          <Text style={styles.statLabel}>Acum</Text>
          <Text style={styles.stat}>{pct(crowdNow(area))}</Text>
        </View>
        <View>
          <Text style={styles.statLabel}>În 30 min</Text>
          <Text style={styles.stat}>{pct(area.forecast[30])}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <ArrowRight size={22} color={colors.onAccent} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 272,
    borderRadius: radius.lg,
    padding: space.lg + 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.onAccent,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  matchText: { fontFamily: fonts.bold, fontSize: 12 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  walkText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.onAccent },
  name: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.4, color: colors.onAccent, marginTop: space.lg },
  meta: { fontFamily: fonts.semibold, fontSize: 14, color: colors.onAccent, marginTop: 2 },
  reason: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(26,26,26,0.72)',
    marginTop: space.sm,
    minHeight: 38,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.xl,
    marginTop: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(26,26,26,0.14)',
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11.5, color: 'rgba(26,26,26,0.65)' },
  stat: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.onAccent, marginTop: 1 },
});
