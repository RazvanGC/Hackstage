import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Clock, Footprints, Star } from 'lucide-react-native';
import { ratingText } from '../../lib/itineraries';
import { colors, fonts, heatColor, radius, space } from '../../theme';

// Food / drinks spot with how long the line is right now.
// rating: 1–5, from the visitors' votes (src/state/itineraryVotes.js); optional.
export default function FoodCard({ place, rating = undefined, onPress }) {
  const { name, kind, wait, walkMin, cover } = place;
  // 0 min → calm (blue), 15+ min → packed (pink)
  const heat = heatColor(wait / 15);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      accessibilityLabel={`${name}, ${wait} minute la coadă`}
    >
      <View>
        <Image source={cover} style={styles.photo} contentFit="cover" transition={200} />
        <View style={[styles.wait, { backgroundColor: heat }]}>
          <Clock size={12} color={colors.onAccent} strokeWidth={2.5} />
          <Text style={styles.waitText}>{wait} min</Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.metaText}>{kind}</Text>
          <Text style={styles.metaText}>·</Text>
          <Footprints size={12} color={colors.textMuted} />
          <Text style={styles.metaText}>{walkMin} min</Text>
          {Number.isFinite(rating) && (
            <>
              <Text style={styles.metaText}>·</Text>
              <Star size={12} color={colors.pink} fill={colors.pink} />
              <Text style={[styles.metaText, { color: colors.text }]}>{ratingText(rating)}</Text>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 176,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  photo: { width: '100%', height: 112, backgroundColor: colors.surfaceRaised },
  wait: {
    position: 'absolute',
    left: space.sm,
    bottom: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  waitText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onAccent },
  body: { paddingHorizontal: space.md, paddingVertical: space.md - 2 },
  name: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  metaText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted },
});
