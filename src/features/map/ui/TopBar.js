// Bara de sus, compactă (2 rânduri): căutare (cu evenimentul activ ca buton în câmp),
// asistent, straturi și filtrele rapide. 3D/2D stă în coloana de controale din dreapta.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Layers, Search, Sparkles } from 'lucide-react-native';
import { FILTERS } from '../data/categories';
import { colors, fonts, radius } from '../../../theme';
import { Chip, glass, RoundButton } from './kit';

export const TOP_BAR_HEIGHT = 104; // fără safe area: căutare 46 + spațiu + filtre 36 + margini

export default function TopBar({ top, filter, onFilter, onSearch, onLayers, onRecommend, badge, onBadge }) {
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingTop: top + 6 }]}>
      <View style={styles.row}>
        <Pressable onPress={onSearch} style={({ pressed }) => [styles.search, glass, pressed && { opacity: 0.85 }]}>
          <Search size={18} color={colors.textMuted} />
          <Text style={styles.searchText} numberOfLines={1}>
            Caută pe hartă
          </Text>
          {badge ? (
            <Pressable
              onPress={onBadge}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Eveniment: ${badge}`}
              style={({ pressed }) => [styles.badge, pressed && { opacity: 0.7 }]}
            >
              <View style={styles.liveDot} />
              <Text style={styles.badgeText} numberOfLines={1}>
                {badge}
              </Text>
            </Pressable>
          ) : null}
        </Pressable>
        <RoundButton onPress={onRecommend} label="Întreabă harta">
          <Sparkles size={19} color={colors.pink} />
        </RoundButton>
        <RoundButton onPress={onLayers} label="Straturi și setări">
          <Layers size={19} color={colors.text} />
        </RoundButton>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsScroll}>
        {FILTERS.map((f) => (
          <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => onFilter(f.id)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  search: {
    flex: 1,
    height: 46,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 6,
    backgroundColor: 'rgba(17,17,17,0.94)',
  },
  searchText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.textMuted, flex: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 32,
    maxWidth: 140,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.pink },
  badgeText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.pink, flexShrink: 1 },
  chipsScroll: { marginTop: 10, flexGrow: 0 },
  chips: { paddingHorizontal: 14, gap: 8 },
});
