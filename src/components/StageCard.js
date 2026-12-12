import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { colors, fonts, radius, space } from '../theme';

// Mirrors the "Alegi ziua" / "Any-Day" ticket cards from the site.
export default function StageCard({ stage, tone = 'pink', onPress }) {
  const bg = tone === 'pink' ? colors.pink : colors.blue;
  const level = stage.crowd > 0.75 ? 'Foarte aglomerat' : stage.crowd > 0.5 ? 'Aglomerat' : 'Liniștit';

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: bg }, pressed && { opacity: 0.85 }]}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{stage.name}</Text>
          <Text style={styles.sub} numberOfLines={1}>{stage.live}</Text>
        </View>
        <ArrowRight size={20} color={colors.onAccent} />
      </View>

      <View style={styles.meter}>
        <View style={[styles.meterFill, { width: `${Math.round(stage.crowd * 100)}%` }]} />
      </View>
      <Text style={styles.level}>{level}</Text>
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
  meterFill: { height: '100%', borderRadius: 3, backgroundColor: colors.onAccent },
  level: { fontFamily: fonts.semibold, fontSize: 12, color: colors.onAccent, marginTop: space.sm },
});
