import BookmarkButton from '../BookmarkButton';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ArrowUpRight } from 'lucide-react-native';
import { colors, fonts, radius, space } from '../../theme';

// Concert poster, like the cards in the Nibiru app.
// Live → watch it now (story); otherwise → tickets on nibiru.net.
export default function EventCard({ event, onPress }) {
  const { artist, area, when, live, price, poster } = event;

  return (
    <View>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
        accessibilityLabel={`${artist}, ${area.name}, ${when}${live ? '' : ', bilete'}`}
      >
        <View>
          <Image source={poster} style={styles.poster} contentFit="cover" transition={200} />
          <View style={[styles.when, live && styles.whenLive]}>
            {live && <View style={styles.liveDot} />}
            <Text style={[styles.whenText, live && styles.whenTextLive]}>{when}</Text>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.artist} numberOfLines={1}>
            {artist}
          </Text>
          <Text style={styles.venue} numberOfLines={1}>
            {area.name}
          </Text>
          <View style={styles.cta}>
            <Text style={styles.ctaText}>
              {live ? 'Vezi live' : price ? `${price} RON` : 'Bilete'}
            </Text>
            {!live && <ArrowUpRight size={15} color={colors.onAccent} strokeWidth={2.5} />}
          </View>
        </View>
      </Pressable>
      <View style={{ position: 'absolute', right: 8, top: 8 }}>
        <BookmarkButton item={event} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 172,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  poster: { width: '100%', aspectRatio: 645 / 881, backgroundColor: colors.surfaceRaised },
  when: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  whenLive: { backgroundColor: colors.pink },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.onAccent },
  whenText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.text },
  whenTextLive: { color: colors.onAccent },

  body: { padding: space.md },
  artist: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.text },
  venue: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: space.md,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 8,
  },
  ctaText: { fontFamily: fonts.bold, fontSize: 13, color: colors.onAccent },
});
