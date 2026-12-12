// Bara de sus: căutare, recomandări, straturi, filtre rapide și comutatorul 3D/2D
// (poziționat ca în aplicația oficială NIBIRU, stânga-sus).
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Layers, Search, Sparkles } from 'lucide-react-native';
import { FILTERS } from '../data/categories';
import { colors, fonts, radius } from '../../../theme';
import { Chip, glass, RoundButton } from './kit';

export function ModeToggle({ mode, onChange }) {
  return (
    <View style={[styles.toggle, glass]}>
      {['3d', '2d'].map((m) => {
        const active = mode === m;
        return (
          <Pressable key={m} onPress={() => onChange(m)} style={[styles.toggleItem, active && styles.toggleActive]}>
            <Text style={[styles.toggleText, active && styles.toggleTextActive]}>{m.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TopBar({ top, filter, onFilter, onSearch, onLayers, onRecommend, mode, onMode, badge }) {
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingTop: top + 6 }]}>
      <View style={styles.row}>
        <Pressable onPress={onSearch} style={({ pressed }) => [styles.search, glass, pressed && { opacity: 0.85 }]}>
          <Search size={18} color={colors.textMuted} />
          <Text style={styles.searchText} numberOfLines={1}>
            Caută locații, prieteni, mâncare…
          </Text>
        </Pressable>
        <RoundButton onPress={onRecommend} label="Recomandări">
          <Sparkles size={19} color={colors.pink} />
        </RoundButton>
        <RoundButton onPress={onLayers} label="Straturi">
          <Layers size={19} color={colors.text} />
        </RoundButton>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        style={styles.chipsScroll}
      >
        {FILTERS.map((f) => (
          <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => onFilter(f.id)} />
        ))}
      </ScrollView>

      <View pointerEvents="box-none" style={styles.subRow}>
        <ModeToggle mode={mode} onChange={onMode} />
        {badge ? (
          <View style={[styles.badge, glass]}>
            <View style={styles.liveDot} />
            <Text style={styles.badgeText} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  search: {
    flex: 1,
    height: 46,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  searchText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.textMuted, flex: 1 },
  chipsScroll: { marginTop: 10, flexGrow: 0 },
  chips: { paddingHorizontal: 16, gap: 8 },
  subRow: { paddingHorizontal: 16, marginTop: 10, flexDirection: 'row', gap: 8, alignItems: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, height: 36, paddingHorizontal: 12, maxWidth: 190 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pink },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  toggle: { flexDirection: 'row', borderRadius: radius.pill, padding: 3 },
  toggleItem: { paddingHorizontal: 14, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  toggleActive: { backgroundColor: colors.pink },
  toggleText: { fontFamily: fonts.extrabold, fontSize: 12.5, color: colors.textMuted, letterSpacing: 0.5 },
  toggleTextActive: { color: colors.onAccent },
});
