import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { timeAgo } from '../../services/previews';
import { colors, fonts, radius } from '../../theme';

// A running live / preview, shown as a story-style bubble.
export default function LiveBubble({ live, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.wrap}>
      <View style={styles.ring}>
        <Image source={live.thumb} style={styles.img} contentFit="cover" transition={200} />
        <View style={styles.badge}>
          <Text style={styles.badgeText}>LIVE</Text>
        </View>
      </View>
      <Text style={styles.area} numberOfLines={1}>{live.area.name}</Text>
      <Text style={styles.viewers}>
        {live.viewers != null ? `${live.viewers} se uită` : timeAgo(live.createdAt)}
      </Text>
    </Pressable>
  );
}

const SIZE = 74;

const styles = StyleSheet.create({
  wrap: { width: SIZE + 12, alignItems: 'center' },
  ring: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2.5,
    borderColor: colors.pink,
    padding: 3,
  },
  img: { width: '100%', height: '100%', borderRadius: SIZE / 2, backgroundColor: colors.surface },
  badge: {
    position: 'absolute',
    bottom: -7,
    alignSelf: 'center',
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.bg,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  badgeText: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 0.5, color: colors.onAccent },
  area: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text, marginTop: 12 },
  viewers: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, marginTop: 1 },
});
