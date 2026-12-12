import { StyleSheet, Text, View } from 'react-native';
import { useSchedule } from '../../data/hooks';
import { colors, fonts, radius, space } from '../../theme';

// End of the evening: steps done, places discovered, what you listened to.
// summary: from useJourney().summary() (Nibiru Wrapped later).
export default function Summary({ summary, style = undefined }) {
  const schedule = useSchedule();
  const music = summary.music.map((id) => schedule.find((a) => a.id === id)?.title).filter(Boolean);
  const stats = [
    [summary.done, summary.done === 1 ? 'pas' : 'pași'],
    [`${summary.discovered}/${summary.places}`, 'locuri'],
    [music.length, music.length === 1 ? 'concert' : 'concerte'],
  ];

  return (
    <View style={[styles.card, style]}>
      <Text style={styles.title}>Seara ta, pe scurt</Text>
      <View style={styles.stats}>
        {stats.map(([value, label]) => (
          <View key={label} style={styles.stat}>
            <Text style={styles.value}>{value}</Text>
            <Text style={styles.label}>{label}</Text>
          </View>
        ))}
      </View>
      {music.length > 0 && (
        <Text style={styles.music} numberOfLines={2}>
          {music.join(' · ')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
  stats: { flexDirection: 'row', marginTop: space.lg },
  stat: { flex: 1 },
  value: { fontFamily: fonts.extrabold, fontSize: 28, letterSpacing: -0.5, color: colors.pink },
  label: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted },
  music: { fontFamily: fonts.semibold, fontSize: 13, color: colors.blue, marginTop: space.lg },
});
