import BookmarkButton from '../BookmarkButton';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ArrowUpRight } from 'lucide-react-native';
import { NIBIRU_URL } from '../../data/mock';
import { openNibiru } from '../../lib/links';
import { colors, fonts, radius, space } from '../../theme';
import SectionHeader, { GUTTER } from './SectionHeader';

// Upcoming Nibiru festivals, dropped into the feed like a suggestions block.
// Tapping opens the festival's page on nibiru.net, where tickets are sold.
export default function FestivalCarousel({ festivals }) {
  return (
    <View style={styles.wrap}>
      <SectionHeader
        title="Festivaluri"
        action="Vezi tot"
        onAction={() => openNibiru(NIBIRU_URL)}
        style={styles.header}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        decelerationRate="fast"
        snapToInterval={CARD + space.md}
      >
        {festivals.map((f) => (
          <View key={f.id}>
            <Pressable
              onPress={() => openNibiru(f.url)}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
              accessibilityLabel={`${f.name}, ${f.dates}, bilete pe Nibiru`}
            >
              <Image source={f.poster} style={styles.poster} contentFit="cover" transition={200} />
              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={2}>
                  {f.name}
                </Text>
                <Text style={styles.dates}>{f.dates}</Text>
                <View style={{ flex: 1 }} />
                <View style={styles.cta}>
                  <Text style={styles.ctaText}>de la {f.from} RON</Text>
                  <ArrowUpRight size={15} color={colors.pink} strokeWidth={2.5} />
                </View>
              </View>
            </Pressable>
            <View style={{ position: 'absolute', left: 8, top: 8 }}>
              <BookmarkButton item={f} />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const CARD = 292;

const styles = StyleSheet.create({
  wrap: { marginHorizontal: -GUTTER },
  header: { marginTop: 0 },
  row: { paddingHorizontal: GUTTER, gap: space.md },
  card: {
    width: CARD,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  poster: { width: 108, aspectRatio: 332 / 467, backgroundColor: colors.surfaceRaised },
  body: { flex: 1, padding: space.md + 2 },
  name: { fontFamily: fonts.extrabold, fontSize: 16, lineHeight: 20, color: colors.text },
  dates: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 4 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ctaText: { fontFamily: fonts.bold, fontSize: 14, color: colors.pink },
});
