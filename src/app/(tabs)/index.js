<<<<<<< Updated upstream
import { useMemo } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import PostCard, { openPlace } from '../../components/PostCard';
import EventCard from '../../components/home/EventCard';
import FestivalCarousel from '../../components/home/FestivalCarousel';
import FoodCard from '../../components/home/FoodCard';
import RecommendationCard from '../../components/home/RecommendationCard';
import SectionHeader, { GUTTER } from '../../components/home/SectionHeader';
import StageBubble from '../../components/home/StageBubble';
import { useEvents, useFeed, useFestivals, useFood, useRecommendations, useStories } from '../../data/hooks';
import { NIBIRU_URL } from '../../data/mock';
import { openNibiru } from '../../lib/links';
import { colors, fonts, radius, space } from '../../theme';

const openStory = (id) => router.push({ pathname: '/stage/[id]', params: { id } });
const FESTIVALS_AFTER = 2; // the festivals block sits after this many posts

// Home: stories (official cameras + venues) → picks for you → concerts → food → feed.
export default function Home() {
  const insets = useSafeAreaInsets();
  const stories = useStories();
  const recs = useRecommendations();
  const events = useEvents();
  const food = useFood();
  const festivals = useFestivals();
  const feed = useFeed();

  const items = useMemo(
    () => [...feed.slice(0, FESTIVALS_AFTER), { id: 'festivals', block: true }, ...feed.slice(FESTIVALS_AFTER)],
    [feed]
  );

  const header = (
    <View>
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <Text style={styles.logo}>NIBIRU</Text>
          <Text style={styles.logoTag}>Heatmap</Text>
        </View>
        <View style={styles.topActions}>
          <Pressable style={styles.iconBtn} accessibilityLabel="Caută">
            <Search size={20} color={colors.text} />
          </Pressable>
          <Pressable style={styles.iconBtn} accessibilityLabel="Notificări">
            <Bell size={20} color={colors.text} />
            <View style={styles.badge} />
          </Pressable>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stories}>
        {stories.map((s) => (
          <StageBubble key={s.id} story={s} onPress={() => openStory(s.id)} />
        ))}
      </ScrollView>

      <SectionHeader title="Pentru tine" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {recs.map((r, i) => (
          <RecommendationCard key={r.areaId} rec={r} tone={i % 2 === 0 ? 'pink' : 'blue'} onPress={() => openStory(r.areaId)} />
        ))}
      </ScrollView>

      <SectionHeader title="Concerte" action="Vezi tot" onAction={() => openNibiru(NIBIRU_URL)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {events.map((e) => (
          <EventCard key={e.id} event={e} onPress={() => (e.live ? openStory(e.areaId) : openNibiru(e.url))} />
        ))}
      </ScrollView>

      <SectionHeader title="Mâncare și băuturi" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {food.map((f) => (
          <FoodCard key={f.id} place={f} onPress={() => openPlace(f.id)} />
        ))}
      </ScrollView>

      <SectionHeader title="Recente" style={styles.feedTitle} />
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: GUTTER }}>
            {item.block ? <FestivalCarousel festivals={festivals} /> : <PostCard post={item} />}
          </View>
        )}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: space.lg }} />}
        contentContainerStyle={{ paddingTop: insets.top + space.xs, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    paddingVertical: space.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  logo: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.text },
  logoTag: { fontFamily: fonts.bold, fontSize: 15, color: colors.pink },
  topActions: { flexDirection: 'row', gap: space.sm },
  // Rounded squares, like the header buttons in the Nibiru app.
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { position: 'absolute', top: 11, right: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pink },

  stories: { paddingHorizontal: GUTTER - 7, paddingTop: space.md, paddingBottom: space.xs },
  hScroll: { paddingHorizontal: GUTTER, gap: space.md },
  feedTitle: { marginTop: space.xxl },
});
=======
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import PostCard from '../../components/PostCard';
import RecommendationCard from '../../components/home/RecommendationCard';
import LiveBubble from '../../components/home/LiveBubble';
import ForecastList, { SeeAll } from '../../components/home/ForecastList';
import { useAreas, useFeed, useLives, useMe, useRecommendations } from '../../data/hooks';
import { FESTIVAL, areaById } from '../../data/mock';
import { colors, fonts, radius, space } from '../../theme';

const GUTTER = 20;
const openArea = (areaId) => router.push({ pathname: '/map', params: { area: areaId } });

export default function Home() {
  const insets = useSafeAreaInsets();
  const me = useMe();
  const areas = useAreas();
  const recs = useRecommendations();
  const lives = useLives();
  const feed = useFeed();
  const [filter, setFilter] = useState('all');

  const filters = useMemo(
    () => [
      { id: 'all', label: 'Toate' },
      { id: 'forYou', label: 'Pentru tine' },
      ...[...new Set(areas.map((a) => a.genre))].map((g) => ({ id: g, label: g })),
    ],
    [areas]
  );

  const posts = useMemo(() => {
    if (filter === 'all') return feed;
    const match = (p) => {
      const genre = areaById(p.areaId)?.genre;
      return filter === 'forYou' ? me.tastes.includes(genre) : genre === filter;
    };
    return feed.filter(match);
  }, [filter, feed, me]);

  const forecast = useMemo(() => [...areas].sort((a, b) => b.forecast[30] - a.forecast[30]), [areas]);

  const header = (
    <View>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <Text style={styles.logo}>NIBIRU</Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>Heatmap</Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <Pressable style={styles.iconBtn}>
            <Search size={20} color={colors.text} />
          </Pressable>
          <Pressable style={styles.iconBtn}>
            <Bell size={20} color={colors.text} />
            <View style={styles.badge} />
          </Pressable>
        </View>
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>Live · {FESTIVAL}</Text>
        </View>
        <Text style={styles.hello}>Salut, {me.firstName} 👋</Text>
        <Text style={styles.title}>Unde e party-ul{'\n'}acum?</Text>
      </View>

      {/* Personal recommendations (ML) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recomandat pentru tine</Text>
        <Text style={styles.sectionSub}>Pe baza gusturilor tale: {me.tastes.join(', ')}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {recs.map((r, i) => (
          <RecommendationCard
            key={r.areaId}
            rec={r}
            tone={i % 2 === 0 ? 'pink' : 'blue'}
            onPress={() => openArea(r.areaId)}
          />
        ))}
      </ScrollView>

      {/* Lives / previews */}
      <View style={[styles.section, styles.sectionGap]}>
        <Text style={styles.sectionTitle}>Live acum</Text>
        <Text style={styles.sectionSub}>Vezi vibe-ul înainte să ajungi acolo</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {lives.map((l) => (
          <LiveBubble key={l.id} live={l} onPress={() => openArea(l.areaId)} />
        ))}
      </ScrollView>

      {/* Crowd forecast (ML) */}
      <View style={[styles.section, styles.sectionGap, styles.sectionRow]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>Prognoză aglomerare</Text>
          <Text style={styles.sectionSub}>Cât de plin va fi în fiecare zonă</Text>
        </View>
        <SeeAll label="Toate" onPress={() => router.push('/zones')} />
      </View>
      <View style={{ paddingHorizontal: GUTTER }}>
        <ForecastList areas={forecast} onPressArea={(a) => openArea(a.id)} />
      </View>

      {/* Feed */}
      <View style={[styles.section, styles.sectionGap]}>
        <Text style={styles.sectionTitle}>Ce se întâmplă</Text>
        <Text style={styles.sectionSub}>Clipuri și poze de la oamenii din festival</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.hScroll, { gap: space.sm, paddingBottom: space.xl }]}
      >
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <Pressable key={f.id} onPress={() => setFilter(f.id)} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: GUTTER }}>
            <PostCard post={item} />
          </View>
        )}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: space.xl }} />}
        ListEmptyComponent={<Text style={styles.empty}>Încă nu sunt postări aici.</Text>}
        contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    paddingVertical: space.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logo: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.text },
  brandTag: { backgroundColor: colors.pinkDim, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  brandTagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink },
  topActions: { flexDirection: 'row', gap: space.sm },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { position: 'absolute', top: 10, right: 11, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pink },

  hero: { paddingHorizontal: GUTTER, paddingTop: space.xxl, paddingBottom: space.xxl },
  livePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pink },
  livePillText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  hello: { fontFamily: fonts.medium, fontSize: 16, color: colors.textMuted, marginTop: space.xl },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.9,
    color: colors.text,
    marginTop: space.xs,
  },

  section: { paddingHorizontal: GUTTER, marginBottom: space.lg },
  sectionGap: { marginTop: space.xxl + space.sm },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end' },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 19, color: colors.text },
  sectionSub: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textMuted, marginTop: 3 },
  hScroll: { paddingHorizontal: GUTTER, gap: space.md },

  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  chipTextActive: { color: colors.onAccent },

  empty: { fontFamily: fonts.medium, fontSize: 14, color: colors.textFaint, textAlign: 'center', paddingTop: space.xl },
});
>>>>>>> Stashed changes
