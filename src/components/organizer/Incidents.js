// Incidents reported by people: new → „Preiau” → „Rezolvat”.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { INCIDENT_KINDS } from '../../data/organizer';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import { Tag } from './ui';

const ACTION = { new: 'Preiau', seen: 'Rezolvat' };

export default function Incidents({ incidents, placeById, onAdvance }) {
  return (
    <View style={styles.list}>
      {incidents.map((i) => (
        <View key={i.id} style={[styles.row, i.status === 'resolved' && styles.resolved]}>
          <View style={styles.body}>
            <View style={styles.meta}>
              <Tag tone={i.status === 'new' ? 'pink' : 'muted'}>{INCIDENT_KINDS[i.kind] ?? i.kind}</Tag>
              <Text style={styles.where} numberOfLines={1}>
                {placeById(i.zoneId)?.name ?? i.zoneId} · {hhmm(i.at)}
              </Text>
            </View>
            <Text style={styles.text}>{i.text}</Text>
          </View>
          {ACTION[i.status] ? (
            <Pressable
              onPress={() => onAdvance(i.id)}
              style={({ pressed }) => [i.status === 'new' ? styles.primary : styles.secondary, pressed && styles.pressed]}
            >
              <Text style={i.status === 'new' ? styles.primaryText : styles.secondaryText}>{ACTION[i.status]}</Text>
            </Pressable>
          ) : (
            <Text style={styles.done}>Rezolvat</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  resolved: { opacity: 0.45 },
  body: { flex: 1, gap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  where: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  text: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  primary: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  primaryText: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.onAccent },
  secondary: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  secondaryText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  done: { fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted },
  pressed: { opacity: 0.7 },
});
