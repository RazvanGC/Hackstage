// Cardul de traseu (spec. §08): destinație, timp, distanță, aglomerația pe drum
// și alegerea modului de rutare.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Footprints, Navigation, TriangleAlert, X } from 'lucide-react-native';
import { colors, fonts } from '../../../theme';
import { ROUTE_MODES } from '../logic/routing';
import { crowdLevel } from '../logic/levels';
import { formatDistance, formatMinutes } from '../logic/geo';
import { Chip, glass, PrimaryButton, RoundButton, Row } from './kit';

export default function RouteCard({ route, title, onMode, onClose, onStart, style }) {
  const level = crowdLevel(route.avgCrowd);
  return (
    <View style={[styles.card, glass, style]}>
      <Row>
        <View style={styles.icon}>
          <Footprints size={18} color={colors.onAccent} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.eta}>
            {formatMinutes(route.minutes)} <Text style={styles.dist}>· {formatDistance(route.units)}</Text>
          </Text>
          <Text style={styles.to} numberOfLines={1}>
            Spre {title}
          </Text>
        </View>
        <RoundButton onPress={onClose} size={36} label="Închide traseul">
          <X size={18} color={colors.text} />
        </RoundButton>
      </Row>
      <Row style={styles.crowd}>
        <View style={[styles.dot, { backgroundColor: level.color }]} />
        <Text style={styles.crowdText}>
          Pe traseu: {level.label.toLowerCase()}
          {route.mode === 'avoid' ? ' · evită zonele foarte aglomerate' : ''}
          {route.mode === 'accessible' ? ' · fără alei de nisip' : ''}
        </Text>
      </Row>
      {route.warnings?.map((w) => (
        <Row key={w} style={styles.crowd}>
          <TriangleAlert size={14} color="#F5D547" />
          <Text style={styles.warn}>{w}</Text>
        </Row>
      ))}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modes}>
        {ROUTE_MODES.map((m) => (
          <Chip key={m.id} label={m.label} active={route.mode === m.id} onPress={() => onMode(m.id)} tone="blue" />
        ))}
      </ScrollView>
      {onStart && (
        <View style={{ marginTop: 10 }}>
          <PrimaryButton label="Pornește navigarea" icon={<Navigation size={17} color={colors.onAccent} />} onPress={onStart} />
        </View>
      )}
      <Text style={styles.note}>În urgențe, instrucțiunile personalului și semnalizarea oficială au prioritate.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 14 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.pink, alignItems: 'center', justifyContent: 'center' },
  eta: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  dist: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
  to: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 1 },
  crowd: { marginTop: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  crowdText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, flex: 1 },
  modes: { gap: 8, paddingTop: 10 },
  warn: { flex: 1, fontFamily: fonts.medium, fontSize: 12, color: '#F5D547' },
  note: { fontFamily: fonts.regular, fontSize: 11, color: colors.textFaint, marginTop: 8 },
});
