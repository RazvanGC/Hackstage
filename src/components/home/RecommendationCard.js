<<<<<<< Updated upstream
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Footprints, Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react-native';
import { crowdNow, pct } from '../../data/mock';
import { colors, fonts, heatColor, radius, space } from '../../theme';

const SOFT = 'rgba(255,255,255,0.72)';

// Personal pick from the ML model, on a photo of the venue.
export default function RecommendationCard({ rec, tone = 'pink', onPress }) {
  const { area, match } = rec;
  const accent = tone === 'pink' ? colors.pink : colors.blue;
  const now = crowdNow(area);
  const next = area.forecast[30];
  const diff = next - now;
  const Trend = Math.abs(diff) < 0.03 ? Minus : diff > 0 ? TrendingUp : TrendingDown;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.88 }]}>
      <Image source={area.cover} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
      <LinearGradient
        colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.92)']}
        locations={[0, 0.35, 0.8]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.top}>
        <View style={[styles.match, { backgroundColor: accent }]}>
          <Sparkles size={11} color={colors.onAccent} strokeWidth={2.5} />
          <Text style={styles.matchText}>{pct(match)}</Text>
        </View>
        <View style={styles.walk}>
          <Footprints size={13} color={colors.text} />
          <Text style={styles.walkText}>{area.walkMin} min</Text>
        </View>
      </View>

      <View style={styles.bottom}>
        <Text style={styles.name} numberOfLines={1}>
          {area.name}
        </Text>
        <Text style={styles.playing} numberOfLines={1}>
          {area.nowPlaying}
        </Text>

        <View style={styles.stats}>
          <View>
            <Text style={styles.statLabel}>Acum</Text>
            <View style={styles.statRow}>
              <View style={[styles.dot, { backgroundColor: heatColor(now) }]} />
              <Text style={styles.stat}>{pct(now)}</Text>
            </View>
          </View>
          <View>
            <Text style={styles.statLabel}>În 30 min</Text>
            <View style={styles.statRow}>
              <Trend size={15} color={heatColor(next)} strokeWidth={2.5} />
              <Text style={styles.stat}>{pct(next)}</Text>
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 248,
    height: 300,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'space-between',
    padding: space.lg,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  matchText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onAccent },
  walk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  walkText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },

  bottom: {},
  name: { fontFamily: fonts.extrabold, fontSize: 21, letterSpacing: -0.4, color: colors.text },
  playing: { fontFamily: fonts.semibold, fontSize: 13, color: SOFT, marginTop: 1 },
  stats: {
    flexDirection: 'row',
    gap: space.xl,
    marginTop: space.md,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, color: SOFT },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stat: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.text },
});
=======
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
>>>>>>> Stashed changes
