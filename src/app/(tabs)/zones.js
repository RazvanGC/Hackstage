import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { VisitAdvice } from '../../components/VisitAdvice';
import { openPlace } from '../../components/PostCard';
import { useAreas, useFood, useRecommendations } from '../../data/hooks';
import { interests } from '../../data/activities';
import { genres, toggle } from '../../data/profile';
import { useProfile } from '../../state/ProfileState';
import { useAppState } from '../../state/AppState';
import { isSupabaseConfigured } from '../../lib/supabase';
import { modelLocations } from '../../ml/localData';
import { colors, fonts, heatColor, radius, space } from '../../theme';

const horizons = [{ value: 0, label: 'Acum' }, { value: 30, label: '+30 min' }, { value: 60, label: '+60 min' }];
const categories = [{ value: 'all', label: 'Toate' }, { value: 'stage', label: 'Zone' }, { value: 'food', label: 'Mâncare' }, { value: 'recommended', label: 'Pentru tine' }];
const availableGenres = [...new Set([...genres, ...modelLocations.map((location) => location.genre).filter(Boolean)])];
const valueAt = (place, horizon) => horizon === 0 ? place.crowd?.at(-1) : place.forecast?.[horizon];
const percent = (value) => Number.isFinite(value) ? `${Math.round(value * 100)}%` : '—';
const status = (value) => !Number.isFinite(value) ? 'Indisponibil' : value < 0.4 ? 'Liniștit' : value < 0.65 ? 'Moderat' : value < 0.85 ? 'Aglomerat' : 'Foarte aglomerat';

function Chip({ selected, label, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={[styles.chip, selected && styles.chipSelected]}>
    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
  </Pressable>;
}

export default function ZonesScreen() {
  const insets = useSafeAreaInsets();
  const areas = useAreas();
  const food = useFood();
  const recommendations = useRecommendations();
  const { profile, save, busy, advice, active } = useProfile();
  const { scenario, setScenario } = useAppState();
  const [horizon, setHorizon] = useState(0);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('default');
  const [filters, setFilters] = useState(false);
  const [forYou, setForYou] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const ranked = useMemo(() => new Map(recommendations.map((item, index) => [item.areaId, { ...item, index }])), [recommendations]);
  const places = useMemo(() => {
    const list = [...areas.map((place) => ({ ...place, type: 'stage' })), ...food.map((place) => ({ ...place, type: 'food' }))];
    return list.filter((place) => category === 'all' || (category === 'recommended' ? ranked.has(place.id) : place.type === category))
      .sort((a, b) => {
        if (sort === 'match') return (ranked.get(a.id)?.index ?? 999) - (ranked.get(b.id)?.index ?? 999);
        if (sort === 'quiet') return (valueAt(a, horizon) ?? Infinity) - (valueAt(b, horizon) ?? Infinity);
        return 0;
      });
  }, [areas, food, category, sort, horizon, ranked]);
  const change = (field, value) => save({ ...profile, [field]: toggle(profile[field], value) });
  const open = (place) => place.type === 'food' ? openPlace(place.id) : router.push({ pathname: '/stage/[id]', params: { id: place.id } });

  return <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 120, paddingHorizontal: 20 }}>
    <Text style={styles.title}>Zone</Text>
    {active && <VisitAdvice advice={advice} />}
    {!isSupabaseConfigured && <Text style={styles.note}>Date simulate · nu reflectă aglomerația reală</Text>}
    <View style={styles.panel}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: forYou }} onPress={() => setForYou(!forYou)} style={styles.row}>
        <View style={styles.flex}><Text style={styles.heading}>Pentru tine</Text><Text style={styles.note}>Locuri pe gustul tău</Text></View>
        {forYou ? <ChevronUp color={colors.text} size={20} /> : <ChevronDown color={colors.text} size={20} />}
      </Pressable>
      {forYou && <View>
        {recommendations.slice(0, 3).map((item) => <Pressable key={item.id} onPress={() => { setCategory('all'); setExpanded(item.id); }} style={styles.recommendation}>
          <View style={styles.flex}><Text style={styles.name}>{item.area.name}</Text>
            <Text style={styles.note}>{item.compatibility == null ? 'Alege interesele' : `${Math.round(item.compatibility * 100)}% match`}
              {' · '}{percent(valueAt(item.area, 30))} în 30 min</Text></View>
          <Text style={styles.link}>Vezi</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" onPress={() => setEditing(!editing)}><Text style={styles.link}>Editează preferințele</Text></Pressable>
        {editing && <View style={styles.preferences}>
          <Text style={styles.subheading}>Muzică</Text>
          <View style={styles.chips}>{availableGenres.map((genre) => <Chip key={genre} label={genre} selected={profile.genres.includes(genre)} onPress={() => change('genres', genre)} />)}</View>
          <Text style={styles.subheading}>Activități</Text>
          <View style={styles.chips}>{Object.entries(interests).map(([id, label]) => <Chip key={id} label={label} selected={profile.interests.includes(id)} onPress={() => change('interests', id)} />)}</View>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: profile.interests.includes('quiet-crowd'), disabled: busy }}
            disabled={busy} onPress={() => change('interests', 'quiet-crowd')} style={styles.row}>
            <Text style={styles.name}>Prefer locurile mai liniștite</Text>
            <Text style={styles.link}>{profile.interests.includes('quiet-crowd') ? 'Da' : 'Nu'}</Text>
          </Pressable>
        </View>}
      </View>}
    </View>
    <View style={styles.chips}>{categories.map((item) => <Chip key={item.value} label={item.label} selected={category === item.value} onPress={() => setCategory(item.value)} />)}</View>
    <View style={styles.row}>
      <View style={[styles.chips, styles.flex]}>{horizons.map((item) => <Chip key={item.value} label={item.label} selected={horizon === item.value} onPress={() => setHorizon(item.value)} />)}</View>
      <Pressable onPress={() => setFilters(!filters)} accessibilityRole="button" accessibilityState={{ expanded: filters }}><Text style={styles.link}>Filtre</Text></Pressable>
    </View>
    {filters && <View style={styles.panel}>
      <Text style={styles.subheading}>Ordonează după</Text>
      <View style={styles.chips}>
        {[['default', 'Implicit'], ['match', 'Potrivire'], ['quiet', 'Mai liniștite']].map(([id, label]) =>
          <Chip key={id} label={label} selected={sort === id} onPress={() => setSort(id)} />)}
      </View>
      {!isSupabaseConfigured && <><Text style={styles.subheading}>Scenariu demonstrativ</Text><View style={styles.chips}>
        {[['quiet', 'Lejer'], ['balanced', 'Mixt'], ['crowded', 'Aglomerat']].map(([id, label]) =>
          <Chip key={id} label={label} selected={scenario === id} onPress={() => setScenario(id)} />)}
      </View></>}
    </View>}
    {places.map((place) => {
      const selected = expanded === place.id;
      const value = valueAt(place, horizon);
      const rec = ranked.get(place.id);
      const trend = Number.isFinite(valueAt(place, 0)) && Number.isFinite(valueAt(place, 30))
        ? valueAt(place, 30) - valueAt(place, 0) : null;
      return <View key={place.id} style={styles.panel}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: selected }} onPress={() => setExpanded(selected ? null : place.id)} style={styles.row}>
          <View style={styles.flex}><Text style={styles.name}>{place.name}</Text><Text style={styles.note}>{place.type === 'food' ? place.kind : place.genre || 'Zonă'}</Text></View>
          <View style={styles.value}><Text style={[styles.percentage, { color: Number.isFinite(value) ? heatColor(value) : colors.textMuted }]}>{percent(value)}</Text>
            <Text style={styles.note}>{status(value)}</Text></View>
          {selected ? <ChevronUp color={colors.textMuted} size={18} /> : <ChevronDown color={colors.textMuted} size={18} />}
        </Pressable>
        {selected && <View style={styles.details}>
          <View style={styles.chart}>{horizons.map((item) => {
            const point = valueAt(place, item.value);
            return <View key={item.value} style={styles.chartColumn}>
              <Text style={styles.name}>{percent(point)}</Text>
              <View style={[styles.bar, { height: Number.isFinite(point) ? Math.max(4, point * 48) : 4, backgroundColor: heatColor(point) }]} />
              <Text style={styles.note}>{item.label}</Text>
            </View>;
          })}</View>
          <Text style={styles.note}>{trend == null ? 'Prognoză indisponibilă.' : trend > 0.03 ? 'Se așteaptă mai multă aglomerație.' : trend < -0.03 ? 'Se așteaptă mai puțină aglomerație.' : 'Aglomerația se menține aproximativ constantă.'}</Text>
          <Text style={styles.note}>Cel mai bun moment: programul locației nu este confirmat.</Text>
          {place.observedAt && <Text style={styles.note}>Actualizat: {new Date(place.observedAt).toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' })}</Text>}
          <Text style={styles.match}>{rec?.compatibility == null ? 'Alege interesele pentru potrivirea ta' : `${Math.round(rec.compatibility * 100)}% match`}</Text>
          {rec?.compatibility != null && <Pressable onPress={() => setExplanation(explanation === place.id ? null : place.id)}><Text style={styles.link}>De ce?</Text></Pressable>}
          {explanation === place.id && <Text style={styles.note}>{rec?.reason}{rec?.crowdReason ? ` · ${rec.crowdReason}` : ''}</Text>}
          <Pressable onPress={() => open(place)}><Text style={styles.link}>Explorează locul →</Text></Pressable>
        </View>}
      </View>;
    })}
    {!places.length && <Text style={styles.note}>Nu există locații disponibile pentru acest filtru.</Text>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  title: { fontFamily: fonts.extrabold, fontSize: 28, color: colors.text, marginBottom: space.lg },
  panel: { padding: space.lg, marginBottom: space.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  flex: { flex: 1 },
  heading: { color: colors.text, fontSize: 18, fontFamily: fonts.bold },
  name: { color: colors.text, fontSize: 14, fontFamily: fonts.bold },
  subheading: { color: colors.text, fontSize: 13, fontFamily: fonts.semibold, marginVertical: space.sm },
  note: { color: colors.textMuted, fontFamily: fonts.regular, fontSize: 12, marginTop: 3 },
  link: { color: colors.pink, fontFamily: fonts.bold, fontSize: 13, paddingVertical: space.sm },
  recommendation: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, borderBottomWidth: 1, borderColor: colors.border },
  preferences: { paddingTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.sm },
  chip: { paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill },
  chipSelected: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 12 },
  chipTextSelected: { color: colors.onAccent },
  value: { alignItems: 'flex-end' },
  percentage: { fontFamily: fonts.extrabold, fontSize: 18 },
  details: { borderTopWidth: 1, borderColor: colors.border, marginTop: space.md, paddingTop: space.md, gap: space.sm },
  chart: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', minHeight: 90 },
  chartColumn: { alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { width: 30, borderRadius: 5 },
  match: { color: colors.blue, fontFamily: fonts.bold, fontSize: 14 },
});
