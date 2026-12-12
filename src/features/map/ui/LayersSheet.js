// Selectorul de straturi (spec. §09) + Festival/Resort (spec. §04) + zi/noapte.
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../theme';
import { EVENTS } from '../data/modes';
import { RoundButton, SectionTitle } from './kit';
import BottomSheet from './BottomSheet';

export const LAYERS = [
  { id: 'heatmap', label: 'Heatmap', hint: 'Densitate, tendință și fluxuri' },
  { id: 'waits', label: 'Timpi de așteptare', hint: 'Cozi la restaurante, baruri, magazine, servicii' },
  { id: 'friends', label: 'Prieteni', hint: 'Poziții și grupuri' },
  { id: 'toilets', label: 'Toalete', hint: 'Disponibilitate și curățenie' },
  { id: 'live', label: 'Activități live', hint: 'Muzică, petreceri și zone populare' },
  { id: 'pois', label: 'Puncte de interes', hint: 'Locații, atracții, servicii' },
];

function Segmented({ options, value, onChange }) {
  return (
    <View style={styles.seg}>
      {options.map((o) => (
        <Pressable key={o.id} onPress={() => onChange(o.id)} style={[styles.segItem, value === o.id && styles.segActive]}>
          <Text style={[styles.segText, value === o.id && styles.segTextActive]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function LayersSheet({ open, onClose, layers, onToggle, mode, onMode, eventId, onEvent, theme, onTheme }) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      peek={0.62}
      header={
        <View style={styles.header}>
          <Text style={styles.title}>Straturi și mod</Text>
          <RoundButton onPress={onClose} size={36} label="Închide">
            <X size={18} color={colors.text} />
          </RoundButton>
        </View>
      }
    >
      {LAYERS.map((l) => (
        <View key={l.id} style={styles.layer}>
          <View style={{ flex: 1 }}>
            <Text style={styles.layerLabel}>{l.label}</Text>
            <Text style={styles.layerHint}>{l.hint}</Text>
          </View>
          <Switch
            value={layers[l.id]}
            onValueChange={() => onToggle(l.id)}
            trackColor={{ true: colors.pink, false: '#333' }}
            thumbColor="#fff"
          />
        </View>
      ))}

      <SectionTitle>Configurație</SectionTitle>
      <Segmented
        options={[
          { id: 'festival', label: 'Festival Mode' },
          { id: 'resort', label: 'Resort Mode' },
        ]}
        value={mode}
        onChange={onMode}
      />
      <Text style={styles.hint}>
        {mode === 'festival'
          ? 'Scene, artiști, fluxuri mari, intrări, VIP, camping și puncte medicale.'
          : 'Restaurante, baruri, shopping, DJ Corners, parc, sport și relaxare.'}
      </Text>

      {mode === 'festival' && (
        <View style={styles.events}>
          {EVENTS.map((e) => (
            <Pressable key={e.id} onPress={() => onEvent(e.id)} style={[styles.event, eventId === e.id && styles.eventActive]}>
              <Text style={[styles.eventName, eventId === e.id && { color: colors.onAccent }]}>{e.name}</Text>
              <Text style={[styles.eventGenre, eventId === e.id && { color: 'rgba(26,26,26,0.7)' }]}>{e.genre}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <SectionTitle>Aspect</SectionTitle>
      <Segmented
        options={[
          { id: 'night', label: 'Noapte' },
          { id: 'day', label: 'Zi' },
        ]}
        value={theme}
        onChange={onTheme}
      />
      <Text style={styles.hint}>Lista de festivaluri e o referință de proiectare, nu un calendar actualizat.</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  layer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 12,
  },
  layerLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  layerHint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  seg: { flexDirection: 'row', backgroundColor: colors.surfaceRaised, borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segActive: { backgroundColor: colors.pink },
  segText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.textMuted },
  segTextActive: { color: colors.onAccent },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textFaint, marginTop: 8, lineHeight: 18 },
  events: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  event: { borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8 },
  eventActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  eventName: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  eventGenre: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, marginTop: 1 },
});
