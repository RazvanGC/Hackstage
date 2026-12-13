import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDown, Clock3 } from 'lucide-react-native';
import { localTime } from '../../data/visitTiming';
import { colors, fonts, radius, space } from '../../theme';
import Gauge from './Gauge';

// „Când să mergi” on Zone: for each of your picks, the best moment in the next hour and how full
// it will be then. One line each: the time, what and where, a ring with the crowd.
// advice: useProfile().advice ({ status, results: [{ id, areaId, title, area, chosen, current }] })
export default function BestTime({ advice }) {
  if (advice?.status !== 'ok' || !advice.results.length) return null;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Clock3 size={16} color={colors.blue} strokeWidth={2.4} />
        <Text style={styles.title}>Când să mergi</Text>
      </View>
      {advice.results.slice(0, 3).map((item, i) => {
        const later = item.chosen.offset > 0;
        const saved = item.current - item.chosen.percent;
        return (
          <Pressable
            key={item.id}
            disabled={!item.areaId}
            onPress={() => router.push({ pathname: '/stage/[id]', params: { id: item.areaId } })}
            style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.area}: ${later ? `mergi la ${localTime(item.chosen.at)}` : 'mergi acum'}, ocupare ${item.chosen.percent}%`}
          >
            <View style={[styles.when, later && styles.whenLater]}>
              <Text style={[styles.whenText, later && { color: colors.onAccent }]}>
                {later ? localTime(item.chosen.at) : 'Acum'}
              </Text>
            </View>
            <View style={styles.text}>
              <Text style={styles.name} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.area} numberOfLines={1}>
                {item.area}
              </Text>
              {later && saved > 0 && (
                <View style={styles.gain}>
                  <ArrowDown size={12} color={colors.blue} strokeWidth={2.6} />
                  <Text style={styles.gainText}>cu {saved}% mai liber decât acum</Text>
                </View>
              )}
            </View>
            <Gauge value={item.chosen.percent / 100} size={48} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.xs,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.xs },
  title: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.blue },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  when: {
    width: 62,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.blueDim,
  },
  whenLater: { backgroundColor: colors.blue },
  whenText: { fontFamily: fonts.extrabold, fontSize: 13.5, color: colors.blue, fontVariant: ['tabular-nums'] },
  text: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 15.5, color: colors.text },
  area: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 1 },
  gain: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  gainText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.blue },
});
