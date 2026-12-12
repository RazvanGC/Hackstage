// Ticket state for tonight's events with their own ticket. The app follows:
// a sold out event isn't proposed any more and the routes that had it are
// planned again (journey.js, replanReason).
import { StyleSheet, Text, View } from 'react-native';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import { Segmented } from './ui';

const STATES = [
  { id: 'available', label: 'Disponibile' },
  { id: 'few', label: 'Ultimele' },
  { id: 'soldout', label: 'Sold out', danger: true },
];

export default function Tickets({ activities, placeById, onChange, columns = 1 }) {
  return (
    <View style={styles.list}>
      {activities.map((a) => (
        <View key={a.id} style={[styles.row, columns > 1 && styles.half]}>
          <View style={styles.body}>
            <Text style={styles.title} numberOfLines={1}>
              {a.title}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {placeById(a.venueId)?.name} · {hhmm(a.start)}–{hhmm(a.end)} · {a.ticket.price} RON
            </Text>
          </View>
          <Segmented small items={STATES} value={a.ticket.status} onChange={(s) => onChange(a.id, s)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: {
    flexBasis: '100%',
    flexGrow: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  half: { flexBasis: '40%' }, // two per line, growing to fill it
  body: { flex: 1, minWidth: 180, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  meta: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
});
