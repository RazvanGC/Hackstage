import { useMemo } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import { openPlace } from '../../components/PostCard';
import PlaceFeedCard from '../../components/home/PlaceFeedCard';
import EventCard from '../../components/home/EventCard';
import FestivalCarousel from '../../components/home/FestivalCarousel';
import { ActivityIdeas } from '../../components/Activities';
import FoodCard from '../../components/home/FoodCard';
import Itineraries from '../../components/home/Itineraries';
import RecommendationCard from '../../components/home/RecommendationCard';
import SearaTaCard from '../../components/journey/SearaTaCard';
import SectionHeader, { GUTTER } from '../../components/home/SectionHeader';
import StageBubble from '../../components/home/StageBubble';
import { useEvents, useFeedGroups, useFestivals, useFood, useRecommendations, useRemote, useStories } from '../../data/hooks';
import { NIBIRU_URL } from '../../data/mock';
import { useAppState } from '../../state/AppState';
import { usePlaceRatings } from '../../state/itineraryVotes';
import { openNibiru } from '../../lib/links';
import { colors, fonts, radius, space } from '../../theme';

const openStory = (id) => router.push({ pathname: '/stage/[id]', params: { id } });
// Sections woven into the feed: [after this many place cards, section].
const BLOCKS = [
  [2, 'foryou'],
  [4, 'itineraries'],
  [6, 'ideas'],
  [8, 'festivals'],
  [10, 'concerts'],
  [12, 'food'],
];

// Home: stories (the stages and attractions) → „Seara ta” → „Ce se întâmplă acum” (the feed of
// smaller places), with the other sections woven in further down: for you, other visitors'
// itineraries, ideas, festivals, concerts, food.
export default function Home() {
  const insets = useSafeAreaInsets();
  const remote = useRemote();
  const stories = useStories();
  const events = useEvents();
  const food = useFood();
  const recommendations = useRecommendations();
  const festivals = useFestivals();
  const groups = useFeedGroups(); // the feed, one album per place
  const { unreadCount } = useAppState();
  const ratings = usePlaceRatings(); // moved by the votes on other visitors' itineraries

  // „Ce se întâmplă acum” is the body of the screen; the other sections sit between its cards,
  // the further from the app's main job, the lower: [after how many places, section].
  const items = useMemo(() => {
    const list = [];
    groups.forEach((group, index) => {
      BLOCKS.filter(([after]) => after === index).forEach(([, block]) => list.push({ id: block, block }));
      list.push({ id: group.placeId, group });
    });
    // sections placed past the last place still show, in order
    BLOCKS.filter(([after]) => after >= groups.length).forEach(([, block]) => list.push({ id: block, block }));
    return list;
  }, [groups]);
  const storyIds = useMemo(() => new Set(stories.map((s) => s.id)), [stories]);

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

      <SectionHeader title="Ce se întâmplă acum" style={styles.feedTitle} />
      <Text style={styles.feedNote}>
        Baruri, cafenele și magazine unde s-a strâns lumea: cele mai apreciate și mai pline, primele.
        Dă swipe printre pozele fiecăruia.
      </Text>
    </View>
  );

  const sections = {
    foryou: recommendations.length > 0 && (
      <View>
        <SectionHeader title="Pentru tine" style={styles.blockTitle} />
        {!remote && <Text style={styles.demo}>Date simulate</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
          {recommendations.slice(0, 4).map((rec, index) => (
            <RecommendationCard
              key={rec.areaId}
              rec={rec}
              tone={index % 2 ? 'blue' : 'pink'}
              onPress={() => (food.some((place) => place.id === rec.areaId) ? openPlace(rec.areaId) : openStory(rec.areaId))}
            />
          ))}
        </ScrollView>
      </View>
    ),
    itineraries: <Itineraries />,
    ideas: <ActivityIdeas home />,
    festivals: (
      <View style={{ paddingHorizontal: GUTTER }}>
        <FestivalCarousel festivals={festivals} />
      </View>
    ),
    concerts: (
      <View>
        <SectionHeader title="Concerte" action="Vezi tot" onAction={() => openNibiru(NIBIRU_URL)} style={styles.blockTitle} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
          {events.filter((e) => !e.ended).map((e) => (
            <EventCard key={e.id} event={e} onPress={() => (e.live ? openStory(e.areaId) : openNibiru(e.url))} />
          ))}
        </ScrollView>
      </View>
    ),
    food: (
      <View>
        <SectionHeader title="Mâncare și băuturi" style={styles.blockTitle} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
          {food.map((f) => (
            <FoodCard key={f.id} place={f} rating={ratings[f.id]?.rating} onPress={() => openPlace(f.id)} />
          ))}
        </ScrollView>
      </View>
    ),
  };

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) =>
          item.block ? (
            sections[item.block] || null
          ) : (
            <View style={{ paddingHorizontal: GUTTER }}>
              <PlaceFeedCard group={item.group} hasStory={storyIds.has(item.id)} />
            </View>
          )
        }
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
  feedTitle: { marginTop: space.xl },
  blockTitle: { marginTop: space.sm },
  feedNote: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    paddingHorizontal: GUTTER,
    marginTop: -space.xs,
    marginBottom: space.md,
  },
});
