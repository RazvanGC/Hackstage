import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ArrowUpRight } from 'lucide-react-native';
import { crowdLabel, crowdNow, placeById } from '../../data/mock';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';

export const SECTION_TITLES = {
  artist: 'Artiști',
  venue: 'Locații',
  event: 'Evenimente',
  food: 'Mâncare și băuturi',
};

const join = (...parts) => parts.filter(Boolean).join(' · ');

// Picture, second line and whether a tap leaves for nibiru.net, per type.
export function describe({ type, ref }) {
  switch (type) {
    case 'artist':
      return { image: ref.poster, sub: join(ref.area?.name, ref.when), live: ref.live, external: !ref.live };
    case 'venue':
      return { image: ref.cover, sub: join(ref.vibe, ref.crowd?.length ? crowdLabel(crowdNow(ref)) : null) };
    case 'food':
      return { image: ref.cover, sub: join(ref.kind, ref.wait != null ? `${ref.wait} min la coadă` : null) };
    default: {
      // A festival (poster, dates) or one of tonight's activities.
      if (ref.poster) return { image: ref.poster, sub: ref.dates, external: true };
      const place = placeById(ref.venueId);
      return {
        image: place?.cover,
        sub: join(place?.name, ref.start != null ? hhmm(ref.start) : null),
        external: !!ref.ticket?.required && !!ref.ticket.url,
      };
    }
  }
}

function ResultRow({ entry, onPress }) {
  const { image, sub, live, external } = describe(entry);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={join(entry.title, sub)}
    >
      <Image source={image} style={[styles.thumb, entry.type === 'artist' && styles.round]} contentFit="cover" transition={150} />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {entry.title}
        </Text>
        {!!sub && (
          <View style={styles.subRow}>
            {live && <View style={styles.liveDot} />}
            <Text style={[styles.sub, live && styles.subLive]} numberOfLines={1}>
              {sub}
            </Text>
          </View>
        )}
      </View>
      {external && <ArrowUpRight size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

export default memo(ResultRow);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised },
  round: { borderRadius: 26 },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sub: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  subLive: { color: colors.pink },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.pink },
});
