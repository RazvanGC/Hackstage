import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronDown, ChevronUp, Navigation } from 'lucide-react-native';
import { useFeedGroups } from '../../data/hooks';
import { compact, crowdLabel, pct } from '../../data/mock';
import { PREVIEW, categoriesFor, inCategory } from '../../lib/homeFeed';
import { markGoing } from '../../state/goingPosts';
import { colors, fonts, heatColor, radius, space } from '../../theme';
import { routeToPlace } from '../PostCard';
import SectionHeader, { GUTTER } from './SectionHeader';

const openAlbum = (placeId) => router.push({ pathname: '/stage/[id]', params: { id: placeId } });

// „Ce se întâmplă acum” on Home: the bars, food spots, cafés and shops where people are, the
// liveliest first (useFeedGroups). One chip per category, a few places at a time, one line each:
// the photo opens the community's photos (story viewer, likes and comments there), the arrow
// starts the route.
export default function LiveNow() {
  const groups = useFeedGroups();
  const [category, setCategory] = useState('all');
  const [expanded, setExpanded] = useState(false);
  const chips = useMemo(() => categoriesFor(groups), [groups]);
  const list = useMemo(() => inCategory(groups, category), [groups, category]);
  if (!groups.length) return null;
  const shown = expanded ? list : list.slice(0, PREVIEW);
  const hidden = list.length - PREVIEW;

  const pick = (id) => {
    setCategory(id);
    setExpanded(false);
  };

  return (
    <View>
      <SectionHeader title="Ce se întâmplă acum" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {chips.map((c) => {
          const on = c.id === category;
          return (
            <Pressable
              key={c.id}
              onPress={() => pick(c.id)}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.list}>
        {shown.map((group, i) => (
          <PlaceRow key={group.placeId} group={group} first={i === 0} />
        ))}
        {hidden > 0 && (
          <Pressable
            onPress={() => setExpanded(!expanded)}
            style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
          >
            <Text style={styles.moreText}>{expanded ? 'Mai puține' : `Vezi toate · ${list.length}`}</Text>
            {expanded ? <ChevronUp size={16} color={colors.pink} /> : <ChevronDown size={16} color={colors.pink} />}
          </Pressable>
        )}
      </View>
    </View>
  );
}

function PlaceRow({ group, first }) {
  const { place, posts, going } = group;
  const top = posts[0];
  const crowd = place.crowd?.at?.(-1);
  // Food: the line says more than the crowd.
  const status = Number.isFinite(place.wait)
    ? `Coadă ${place.wait} min`
    : Number.isFinite(crowd)
      ? `${pct(crowd)} ${crowdLabel(crowd).toLowerCase()}`
      : null;
  const go = () => {
    markGoing(top.id);
    routeToPlace(place.id);
  };

  return (
    <View style={[styles.row, !first && styles.rowBorder]}>
      <Pressable
        onPress={() => openAlbum(place.id)}
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={`${place.name}, ${place.kind}${status ? `, ${status}` : ''}. ${posts.length} poze de la comunitate.`}
      >
        <View style={styles.ring}>
          <Image source={top.media} style={styles.thumb} contentFit="cover" transition={200} />
        </View>
        <View style={styles.text}>
          <Text style={styles.name} numberOfLines={1}>
            {place.name}
          </Text>
          <View style={styles.meta}>
            {Number.isFinite(crowd) && <View style={[styles.dot, { backgroundColor: heatColor(crowd) }]} />}
            <Text style={styles.metaText} numberOfLines={1}>
              {[status, going > 0 && `${compact(going)} merg`].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>
      </Pressable>
      <Pressable
        onPress={go}
        hitSlop={6}
        style={({ pressed }) => [styles.go, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel={`Vreau să merg la ${place.name}: pornește traseul`}
      >
        <Navigation size={17} color={colors.pink} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const THUMB = 52;

const styles = StyleSheet.create({
  chips: { paddingHorizontal: GUTTER, gap: space.sm, marginBottom: space.md },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.textMuted },
  chipTextOn: { color: colors.bg },

  list: {
    marginHorizontal: GUTTER,
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  // Pink ring = there are photos to see, as on the stories row.
  ring: { padding: 2, borderRadius: 18, borderWidth: 2, borderColor: colors.pink },
  thumb: { width: THUMB, height: THUMB, borderRadius: 14, backgroundColor: colors.surfaceRaised },
  text: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: -0.2, color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  metaText: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  go: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pinkDim,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  moreText: { fontFamily: fonts.bold, fontSize: 14, color: colors.pink },
});
