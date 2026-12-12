import { useCallback, useDeferredValue, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, X } from 'lucide-react-native';
import ResultRow, { SECTION_TITLES } from '../components/search/ResultRow';
import { useSearch } from '../data/hooks';
import { openNibiru } from '../lib/links';
import { colors, fonts, radius, space } from '../theme';
import { closeScreen } from '../lib/nav';

const GUTTER = 20;

const openMap = (placeId) => router.dismissTo({ pathname: '/map', params: { area: placeId } });

// Where a result goes: concerts and anything with its own ticket → nibiru.net
// (live concerts → the venue's story), places → the map.
function open({ type, ref }) {
  if (type === 'artist') {
    if (ref.live) router.push({ pathname: '/stage/[id]', params: { id: ref.areaId } });
    else openNibiru(ref.url);
  } else if (type === 'venue' || type === 'food') {
    openMap(ref.id);
  } else if (ref.url) {
    openNibiru(ref.url); // festival
  } else if (ref.ticket?.required && ref.ticket.url) {
    openNibiru(ref.ticket.url);
  } else {
    openMap(ref.venueId);
  }
}

// Search from Home: artists, places, events, food.
export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const results = useSearch(useDeferredValue(query));
  const sections = results.map((s) => ({ key: s.type, title: SECTION_TITLES[s.type], data: s.items }));
  const empty = query.trim().length > 0 && !sections.length;

  const renderItem = useCallback(({ item }) => <ResultRow entry={item} onPress={() => open(item)} />, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.sm }]}>
      <View style={styles.bar}>
        <View style={styles.field}>
          <Search size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Artiști, locații, mâncare"
            placeholderTextColor={colors.textFaint}
            selectionColor={colors.pink}
            cursorColor={colors.pink}
            style={styles.input}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="never"
            accessibilityLabel="Caută"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Șterge">
              <X size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
        <Pressable onPress={() => closeScreen()} hitSlop={10} accessibilityRole="button">
          <Text style={styles.cancel}>Anulează</Text>
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(e) => e.key}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => <Text style={styles.section}>{section.title}</Text>}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: insets.bottom + space.xxl }}
        ListEmptyComponent={empty ? <Text style={styles.empty}>Niciun rezultat</Text> : null}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: GUTTER,
    paddingBottom: space.sm,
  },
  field: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, height: '100%', padding: 0, fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  cancel: { fontFamily: fonts.bold, fontSize: 15, color: colors.pink },
  section: {
    fontFamily: fonts.extrabold,
    fontSize: 17,
    letterSpacing: -0.2,
    color: colors.text,
    marginTop: space.xl,
    marginBottom: space.xs,
  },
  empty: { fontFamily: fonts.medium, fontSize: 15, color: colors.textFaint, textAlign: 'center', marginTop: space.xxl * 2 },
});
