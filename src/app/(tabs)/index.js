import { useMemo } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import PostCard, { openPlace } from '../../components/PostCard';
import EventCard from '../../components/home/EventCard';
import FestivalCarousel from '../../components/home/FestivalCarousel';
import { ActivityIdeas } from '../../components/Activities';
import FoodCard from '../../components/home/FoodCard';
import RecommendationCard from '../../components/home/RecommendationCard';
import SearaTaCard from '../../components/journey/SearaTaCard';
import SectionHeader, { GUTTER } from '../../components/home/SectionHeader';
import StageBubble from '../../components/home/StageBubble';
import { useEvents, useFeed, useFestivals, useFood, useRecommendations, useStories } from '../../data/hooks';
import { isSupabaseConfigured } from '../../lib/supabase';
import { NIBIRU_URL } from '../../data/mock';
import { useAppState } from '../../state/AppState';
import { openNibiru } from '../../lib/links';
import { colors, fonts, radius, space } from '../../theme';

const openStory = (id) => router.push({ pathname: '/stage/[id]', params: { id } });
const FESTIVALS_AFTER = 2; // the festivals block sits after this many posts

// Home: stories (official cameras + venues) → „Seara ta” → concerts → food → feed.
export default function Home() {
  const insets = useSafeAreaInsets();
  const stories = useStories();
  const events = useEvents();
  const food = useFood();
  const recommendations = useRecommendations();
  const festivals = useFestivals();
  const feed = useFeed();
  const { unreadCount } = useAppState();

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
          <Pressable style={styles.iconBtn} accessibilityLabel="Caută" onPress={() => router.push('/search')}>
            <Search size={20} color={colors.text} />
          </Pressable>
          <Pressable style={styles.iconBtn} accessibilityLabel="Notificări" onPress={() => router.push('/notifications')}>
            <Bell size={20} color={colors.text} />
            {unreadCount > 0 && <View style={styles.badge} />}
          </Pressable>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stories}>
        {stories.map((s) => (
          <StageBubble key={s.id} story={s} onPress={() => openStory(s.id)} />
        ))}
      </ScrollView>

      <SearaTaCard />

      {recommendations.length > 0 && <>
        <SectionHeader title="Pentru tine" />
        {!isSupabaseConfigured && <Text style={styles.demo}>Date simulate</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
          {recommendations.slice(0, 4).map((rec, index) => (
            <RecommendationCard key={rec.areaId} rec={rec} tone={index % 2 ? 'blue' : 'pink'}
              onPress={() => food.some((place) => place.id === rec.areaId) ? openPlace(rec.areaId) : openStory(rec.areaId)} />
          ))}
        </ScrollView>
      </>}

      <SectionHeader title="Concerte" action="Vezi tot" onAction={() => openNibiru(NIBIRU_URL)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {events.filter(e=>!e.ended).map((e) => (
          <EventCard key={e.id} event={e} onPress={() => (e.live ? openStory(e.areaId) : openNibiru(e.url))} />
        ))}
      </ScrollView>

      <ActivityIdeas home />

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
  demo: { marginHorizontal: GUTTER, marginBottom: space.sm, color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12 },
  feedTitle: { marginTop: space.xxl },
});
