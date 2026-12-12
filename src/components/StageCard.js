import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { colors, fonts, radius, space } from '../theme';

// Mirrors the "Alegi ziua" / "Any-Day" ticket cards from the site.
export default function StageCard({ stage, prediction, view = 'current', tone = 'pink', onPress }) {
  const bg = tone === 'pink' ? colors.pink : colors.blue;
  const occupancy = prediction
    ? view === 'forecast' ? prediction.predicted_occupancy : prediction.current_occupancy
    : view === 'current' ? stage.crowd : null;
  const people = prediction && (view === 'forecast' ? prediction.predicted_people : prediction.current_people);
  const level = prediction && (view === 'forecast' ? prediction.predicted_level : prediction.current_level);
  const meterColor = {
    low: colors.occupancyLow,
    medium: colors.occupancyMedium,
    high: colors.occupancyHigh,
  }[level] || colors.onAccent;
  const levelLabel = { low: 'scăzută', medium: 'medie', high: 'ridicată' }[level];
  const statusLabel = prediction && {
    open: 'Deschis',
    closed: 'Închis',
    unsafe: 'Nesigur',
  }[prediction.status];

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: bg }, pressed && { opacity: 0.85 }]}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{stage.name}</Text>
          <Text style={styles.sub} numberOfLines={1}>{stage.live}</Text>
        </View>
        <ArrowRight size={20} color={colors.onAccent} />
      </View>

      {occupancy !== null && (
        <View style={styles.meter}>
          <View style={[styles.meterFill, { width: `${occupancy * 100}%`, backgroundColor: meterColor }]} />
        </View>
      )}
      {prediction && (
        <>
          <Text style={styles.level}>
            {view === 'current' ? 'Acum' : 'În 15 min'}: {Math.floor((people * 100) / prediction.capacity)}% · {levelLabel}
          </Text>
          <Text style={styles.prediction}>Acum: {prediction.current_people} persoane</Text>
          <Text style={styles.prediction}>În 15 min: {prediction.predicted_people} persoane</Text>
          <Text style={styles.prediction}>Capacitate: {prediction.capacity} persoane</Text>
          <Text style={styles.prediction}>Statut simulat: {statusLabel}</Text>
        </>
      )}
      {!prediction && (
        <Text style={styles.level}>
          {view === 'current'
            ? `Date locale simulate: ${Math.floor(stage.crowd * 100)}%`
            : 'Predicție indisponibilă'}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 210,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.onAccent },
  sub: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(26,26,26,0.72)', marginTop: 2 },
  meter: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(26,26,26,0.14)',
    marginTop: space.lg,
    overflow: 'hidden',
  },
  meterFill: { height: '100%', borderRadius: 3 },
  level: { fontFamily: fonts.semibold, fontSize: 12, color: colors.onAccent, marginTop: space.sm },
  prediction: { fontFamily: fonts.medium, fontSize: 12, color: colors.onAccent, marginTop: space.xs },
});
