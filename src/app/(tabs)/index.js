import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import ForYou from '../../components/home/ForYou';
import LiveNow from '../../components/home/LiveNow';
import { GUTTER } from '../../components/home/SectionHeader';
import StageBubble from '../../components/home/StageBubble';
import SearaTaCard from '../../components/journey/SearaTaCard';
import { useStories } from '../../data/hooks';
import { useAppState } from '../../state/AppState';
import { colors, fonts, radius, space } from '../../theme';

const openStory = (id) => router.push({ pathname: '/stage/[id]', params: { id } });

// Home answers one question: what should I do at Nibiru now? One short screen, three sections:
//   „Seara ta”            your next step (or „Am ajuns”); the full route and other visitors'
//                         itineraries are one tap away (/journey)
//   „Pentru tine”         personal picks mixed with what's worth doing right now
//   „Ce se întâmplă acum” where people are, by category, a few places at a time
// Concerts, festivals and tickets belong to the Nibiru app and nibiru.net: here they appear
// only as a pick, with the ticket as a secondary link. Crowd forecasts live in Zone.
export default function Home() {
  const insets = useSafeAreaInsets();
  const stories = useStories();
  const { unreadCount } = useAppState();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + space.xs, paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
    >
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
      <ForYou />
      <LiveNow />
    </ScrollView>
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
});
