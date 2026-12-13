import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowDownWideNarrow, ChevronRight } from 'lucide-react-native';
import BestTime from '../../components/zones/BestTime';
import { useAreas, useRemote } from '../../data/hooks';
import { useProfile } from '../../state/ProfileState';
import { useAppState } from '../../state/AppState';
import { colors, fonts, heatColor, radius, space } from '../../theme';

// Zone: how full the big zones (stages and attractions) are now and in 30 / 60 min, at a glance.
// Only what Home doesn't show: Home has the picks („Pentru tine”) and the smaller places with
// their crowd right now („Ce se întâmplă acum”); preferences are edited in Cont.
const HORIZONS = [
  { value: 0, label: 'Acum' },
  { value: 30, label: '+30 min' },
  { value: 60, label: '+60 min' },
];
const SCENARIOS = [
  ['quiet', 'Lejer'],
  ['balanced', 'Mixt'],
  ['crowded', 'Aglomerat'],
];
const valueAt = (place, horizon) => (horizon === 0 ? place.crowd?.at(-1) : place.forecast?.[horizon]);
const status = (v) =>
  !Number.isFinite(v) ? '—' : v < 0.4 ? 'Liniștit' : v < 0.65 ? 'Moderat' : v < 0.85 ? 'Aglomerat' : 'Foarte aglomerat';
const openZone = (id) => router.push({ pathname: '/stage/[id]', params: { id } });

export default function ZonesScreen() {
  const insets = useSafeAreaInsets();
  const remote = useRemote();
  const areas = useAreas();
  const { advice, active } = useProfile();
  const { scenario, setScenario } = useAppState();
  const [horizon, setHorizon] = useState(0);
  const [quietFirst, setQuietFirst] = useState(false);
  const places = useMemo(
    () =>
      quietFirst
        ? [...areas].sort((a, b) => (valueAt(a, horizon) ?? Infinity) - (valueAt(b, horizon) ?? Infinity))
        : areas,
    [areas, quietFirst, horizon]
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 120, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Zone</Text>
        {!remote && (
          <View style={styles.simulated}>
            <Text style={styles.simulatedText}>Date simulate</Text>
          </View>
        )}
      </View>

      {active && <BestTime advice={advice} />}

      <View style={styles.segmented} accessibilityRole="tablist">
        {HORIZONS.map((h) => {
          const on = h.value === horizon;
          return (
            <Pressable
              key={h.value}
              onPress={() => setHorizon(h.value)}
              style={[styles.segment, on && styles.segmentOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{h.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.listHead}>
        <Text style={styles.listTitle}>{horizon === 0 ? 'Aglomerația acum' : `Prognoza peste ${horizon} min`}</Text>
        <Pressable
          onPress={() => setQuietFirst(!quietFirst)}
          hitSlop={8}
          style={[styles.sort, quietFirst && styles.sortOn]}
          accessibilityRole="switch"
          accessibilityState={{ checked: quietFirst }}
          accessibilityLabel="Cele mai liniștite primele"
        >
          <ArrowDownWideNarrow size={14} color={quietFirst ? colors.onAccent : colors.textMuted} strokeWidth={2.4} />
          <Text style={[styles.sortText, quietFirst && { color: colors.onAccent }]}>Liniștite</Text>
        </Pressable>
      </View>

      <View style={styles.list}>
        {places.map((place, i) => (
          <ZoneRow key={place.id} place={place} horizon={horizon} first={i === 0} />
        ))}
        {!places.length && <Text style={styles.empty}>Nu există zone disponibile acum.</Text>}
      </View>

      {!remote && (
        <View style={styles.demo}>
          <Text style={styles.demoLabel}>Scenariu demo</Text>
          <View style={styles.demoChips}>
            {SCENARIOS.map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => setScenario(id)}
                style={[styles.demoChip, scenario === id && styles.demoChipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: scenario === id }}
              >
                <Text style={[styles.demoChipText, scenario === id && { color: colors.bg }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

// One zone: name and status, three bars (now, +30, +60, the chosen one lit) and the big percentage.
function ZoneRow({ place, horizon, first }) {
  const value = valueAt(place, horizon);
  const color = heatColor(value);
  return (
    <Pressable
      onPress={() => openZone(place.id)}
      style={({ pressed }) => [styles.row, !first && styles.rowBorder, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${place.name}: ${HORIZONS.map((h) => {
        const v = valueAt(place, h.value);
        return `${h.label} ${Number.isFinite(v) ? Math.round(v * 100) + '%' : 'necunoscut'}`;
      }).join(', ')}`}
    >
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={1}>
          {place.name}
        </Text>
        <View style={styles.statusRow}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[styles.status, { color }]}>{status(value)}</Text>
        </View>
      </View>

      <View style={styles.bars}>
        {HORIZONS.map((h) => {
          const v = valueAt(place, h.value);
          return (
            <View key={h.value} style={styles.barTrack}>
              <View
                style={[
                  styles.bar,
                  {
                    height: `${Number.isFinite(v) ? Math.max(8, v * 100) : 8}%`,
                    backgroundColor: heatColor(v),
                    opacity: h.value === horizon ? 1 : 0.3,
                  },
                ]}
              />
            </View>
          );
        })}
      </View>

      <Text style={[styles.percent, { color }]}>{Number.isFinite(value) ? `${Math.round(value * 100)}%` : '—'}</Text>
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.lg },
  title: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.6, color: colors.text },
  simulated: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surfaceRaised },
  simulatedText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },

  segmented: {
    flexDirection: 'row',
    padding: 4,
    marginTop: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segment: { flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.pink },
  segmentText: { fontFamily: fonts.bold, fontSize: 14, color: colors.textMuted },
  segmentTextOn: { color: colors.onAccent },

  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.md },
  listTitle: { fontFamily: fonts.extrabold, fontSize: 18, letterSpacing: -0.3, color: colors.text },
  sort: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  sortText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },

  list: {
    paddingHorizontal: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowText: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: -0.2, color: colors.text },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  status: { fontFamily: fonts.semibold, fontSize: 13 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 34 },
  barTrack: { width: 9, height: '100%', justifyContent: 'flex-end', borderRadius: 3, backgroundColor: colors.surfaceRaised },
  bar: { width: '100%', borderRadius: 3 },
  percent: { width: 58, textAlign: 'right', fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  empty: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, paddingVertical: space.lg },

  demo: { marginTop: space.xl, gap: space.sm },
  demoLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textFaint },
  demoChips: { flexDirection: 'row', gap: space.sm },
  demoChip: { height: 32, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  demoChipOn: { backgroundColor: colors.text, borderColor: colors.text },
  demoChipText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMuted },
});
