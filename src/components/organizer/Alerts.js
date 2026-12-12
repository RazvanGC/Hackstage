// Places full now, filling up within the hour or crowded. „Mesaj” picks
// the zone for a message.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import { Dot, levelColor, pct } from './ui';

const TEXT = {
  full: (a) => `Plin · ${pct(a.crowd)}`,
  fills: (a) => `Se umple la ${hhmm(a.at)} · ${pct(a.crowd)} acum`,
  busy: (a) => `Aglomerat · ${pct(a.crowd)}`,
};

export default function Alerts({ alerts, placeById, onMessage }) {
  if (!alerts.length) return <Text style={styles.empty}>Nicio zonă aglomerată</Text>;
  return (
    <View style={styles.list}>
      {alerts.map((a) => (
        <View key={a.placeId} style={styles.row}>
          <Dot color={levelColor(a.crowd)} size={10} />
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {placeById(a.placeId)?.name}
            </Text>
            <Text style={[styles.what, a.kind !== 'busy' && styles.full]}>
              {TEXT[a.kind](a)}
            </Text>
          </View>
          <Pressable onPress={() => onMessage(a.placeId)} style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
            <Text style={styles.btnText}>Mesaj</Text>
          </Pressable>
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
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  what: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  full: { color: colors.pink },
  btn: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  btnText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  pressed: { opacity: 0.7 },
  empty: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
});
