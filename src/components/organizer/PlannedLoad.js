// How many people have each place in their route, per half hour. The
// brighter the cell, the more people; the current half hour is outlined.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';

const MIN_CELL = 44;
const NAME = 168;
const GAP = 4;

// rows: [{ id, name }] in display order; load: usePlannedLoad().
export default function PlannedLoad({ rows, load, now }) {
  // Cells share the card's width; below MIN_CELL the grid scrolls sideways.
  const [width, setWidth] = useState(0);
  const cell = Math.max(MIN_CELL, Math.floor((width - NAME - GAP * load.slots.length) / load.slots.length));
  const max = Math.max(1, ...Object.values(load.rows).flat());
  const slot = load.slots[1] - load.slots[0];
  const current = load.slots.findIndex((t) => now >= t && now < t + slot);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.grid}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View>
        <View style={styles.row}>
          <View style={styles.name} />
          {load.slots.map((t, i) => (
            <Text key={t} style={[styles.time, { width: cell }, i === current && styles.timeNow]}>
              {t % 60 === 0 || i === current ? hhmm(t) : ''}
            </Text>
          ))}
        </View>
        {rows.map((r) => {
          const counts = load.rows[r.id] ?? load.slots.map(() => 0);
          return (
            <View key={r.id} style={styles.row}>
              <Text style={styles.name} numberOfLines={1}>
                {r.name}
              </Text>
              {counts.map((n, i) => (
                <View
                  key={load.slots[i]}
                  style={[
                    styles.cell,
                    { width: cell },
                    { backgroundColor: n ? `rgba(255,160,209,${0.08 + 0.82 * (n / max)})` : colors.bg },
                    i === current && styles.cellNow,
                  ]}
                >
                  <Text style={[styles.count, n / max > 0.55 && styles.countDark]}>{n || ''}</Text>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP, marginBottom: GAP },
  name: { width: NAME, fontFamily: fonts.bold, fontSize: 13, color: colors.text, paddingRight: space.sm },
  time: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textFaint },
  timeNow: { color: colors.pink },
  cell: { height: 34, borderRadius: radius.sm - 4, alignItems: 'center', justifyContent: 'center' },
  cellNow: { borderWidth: 1.5, borderColor: colors.text },
  count: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  countDark: { color: colors.onAccent },
});
