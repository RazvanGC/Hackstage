import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import { signOut } from 'firebase/auth';
import PostCard from '../components/PostCard';
import StageCard from '../components/StageCard';
import BottomNav from '../components/BottomNav';
import { FESTIVAL, POSTS, STAGES } from '../data/mock';
import { colors, fonts, radius, space } from '../theme';
import { auth } from '../lib/firebase';

const GUTTER = 20;

export default function Home() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState('all');

  async function handleSignOut() {
    await signOut(auth);
  }

  const posts = useMemo(
    () => (filter === 'all' ? POSTS : POSTS.filter((p) => p.stageId === filter)),
    [filter]
  );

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

      {/* Title */}
      <View style={styles.hero}>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>Live · {FESTIVAL}</Text>
        </View>
        <Text style={styles.title}>Ce se întâmplă{'\n'}acum pe scene</Text>
        <Text style={styles.subtitle}>
          Clipuri și poze de la oamenii din festival, cu locul exact de unde au fost postate.
        </Text>
      </View>

      {/* Stages */}
      <Text style={styles.sectionTitle}>Cele mai aglomerate scene</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hScroll}
      >
        {STAGES.map((s, i) => (
          <StageCard
            key={s.id}
            stage={s}
            tone={i % 2 === 0 ? 'pink' : 'blue'}
            onPress={() => setFilter(s.id)}
          />
        ))}
      </ScrollView>

      {/* Filters */}
      <View style={styles.feedHead}>
        <Text style={styles.sectionTitleInline}>Postări recente</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.hScroll, { gap: space.sm }]}
      >
        {[{ id: 'all', name: 'Toate' }, ...STAGES].map((s) => {
          const active = filter === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => setFilter(s.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.name}</Text>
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
        ListEmptyComponent={
          <Text style={styles.empty}>Încă nu sunt postări de la scena asta.</Text>
        }
        contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      />
      <BottomNav active="home" onProfilePress={handleSignOut} />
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
  brandTag: {
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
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
  badge: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.pink,
  },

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
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: colors.text,
    marginTop: space.lg,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.textMuted,
    marginTop: space.md,
    maxWidth: 330,
  },

  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.text,
    paddingHorizontal: GUTTER,
    marginBottom: space.md,
  },
  hScroll: { paddingHorizontal: GUTTER, gap: space.md },
  feedHead: { paddingHorizontal: GUTTER, marginTop: space.xxl + space.sm, marginBottom: space.md },
  sectionTitleInline: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },

  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginBottom: space.xl,
  },
  chipActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  chipTextActive: { color: colors.onAccent },

  empty: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textFaint,
    textAlign: 'center',
    paddingTop: space.xl,
  },
});
