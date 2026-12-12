import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius } from '../../theme';

const SIZE = 68;
const RING = 2.5;
const GAP = 3;

// Story bubble for a venue or for the official account.
// Pink→blue ring while it has posts you haven't seen.
export default function StageBubble({ story, onPress }) {
  const { name, thumb, live, unseen, official } = story;
  const photo = (
    <View style={styles.inner}>
      <Image
        source={thumb}
        style={[styles.img, official && styles.logo]}
        contentFit={official ? 'contain' : 'cover'}
        transition={200}
      />
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.wrap, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${name}${live ? ', live' : ''}`}
    >
      <View>
        {unseen ? (
          <LinearGradient colors={[colors.pink, colors.blue]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring}>
            {photo}
          </LinearGradient>
        ) : (
          <View style={[styles.ring, styles.ringSeen]}>{photo}</View>
        )}
        {live && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>LIVE</Text>
          </View>
        )}
      </View>
      <Text style={[styles.name, !unseen && styles.nameSeen]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE + 14, alignItems: 'center' },
  ring: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, padding: RING },
  ringSeen: { borderWidth: 1.5, borderColor: colors.border, padding: RING - 1 },
  inner: { flex: 1, borderRadius: SIZE / 2, backgroundColor: colors.bg, padding: GAP },
  img: { flex: 1, borderRadius: SIZE / 2, backgroundColor: colors.surface },
  logo: { backgroundColor: colors.bg },
  badge: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.bg,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: { fontFamily: fonts.extrabold, fontSize: 9, letterSpacing: 0.5, color: colors.onAccent },
  name: { fontFamily: fonts.medium, fontSize: 12, color: colors.text, marginTop: 9 },
  nameSeen: { color: colors.textMuted },
});
