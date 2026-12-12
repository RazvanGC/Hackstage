import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import PostCard from '../../components/PostCard';
import RecommendationCard from '../../components/home/RecommendationCard';
import StageBubble from '../../components/home/StageBubble';
import { useFeed, useRecommendations, useStages } from '../../data/hooks';
import { colors, fonts, radius, space } from '../../theme';

const GUTTER = 20;
const openArea = (areaId) => router.push({ pathname: '/map', params: { area: areaId } });
const openStage = (areaId) => router.push({ pathname: '/stage/[id]', params: { id: areaId } });

// Home: stages as stories → picks for you (ML) → live posts from the festival.
export default function Home() {
  const insets = useSafeAreaInsets();
  const stages = useStages();
  const recs = useRecommendations();
  const feed = useFeed();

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
        {stages.map((s) => (
          <StageBubble key={s.area.id} stage={s} onPress={() => openStage(s.area.id)} />
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>Pentru tine</Text>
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

      <Text style={[styles.sectionTitle, styles.feedTitle]}>Recente</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={feed}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: GUTTER }}>
            <PostCard post={item} />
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

  stories: { paddingHorizontal: GUTTER - 5, paddingTop: space.md, paddingBottom: space.xs },

  sectionTitle: {
    fontFamily: fonts.extrabold,
    fontSize: 20,
    letterSpacing: -0.3,
    color: colors.text,
    paddingHorizontal: GUTTER,
    marginTop: space.xl + space.xs,
    marginBottom: space.md,
  },
  feedTitle: { marginTop: space.xxl },
  hScroll: { paddingHorizontal: GUTTER, gap: space.md },
});
