// Selectorul de straturi (spec. §09) + Festival/Resort (spec. §04) + zi/noapte.
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../theme';
import { EVENTS } from '../data/modes';
import { NOTIFICATION_PREFS } from '../integration/notificationPrefs';
import { RoundButton, SectionTitle } from './kit';
import BottomSheet from './BottomSheet';

// Cele trei heatmap-uri se activează independent (spec. 2.0 §4): o coadă lungă
// nu trebuie confundată cu o petrecere spontană.
export const LAYERS = [
  { id: 'crowd', label: 'Crowd Heatmap', hint: 'Densitatea generală (verde → roșu), raportată la capacitate', swatch: '#FF9F43' },
  { id: 'party', label: 'Party Heatmap · Live Pulse', hint: 'Muzică, dans, atmosferă — petreceri spontane', swatch: '#FF5FB4' },
  { id: 'queue', label: 'Queue Heatmap', hint: 'Cozi în minute la mâncare, baruri, toalete, atracții, acces', swatch: '#F5D547' },
  { id: 'friends', label: 'Prieteni', hint: 'Poziții și grupuri' },
  { id: 'toilets', label: 'Toalete', hint: 'Disponibilitate și curățenie' },
  { id: 'live', label: 'Scene live și tendințe', hint: 'Program și zone în creștere' },
  { id: 'pois', label: 'Puncte de interes', hint: 'Locații, atracții, servicii' },
  { id: 'transport', label: 'Transport', hint: 'Gara, stațiile și autobuzele NIBIRU' },
  { id: 'history', label: 'Traseul meu de azi', hint: 'Istoric privat, doar cu acord' },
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

function fmtMin(m) {
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

export default function LayersSheet({
  open, onClose, layers, onToggle, mode, onMode, eventId, onEvent, theme, onTheme, history, consent, onConsent, onClearHistory, events,
  notifPrefs = {}, onNotifPref,
}) {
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
          {l.swatch ? <View style={[styles.swatch, { backgroundColor: l.swatch }]} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.layerLabel}>{l.label}</Text>
            <Text style={styles.layerHint}>{l.hint}</Text>
          </View>
          <Switch
            disabled={l.id === 'history' && !consent}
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

      <SectionTitle>Istoric pentru Daily Recap</SectionTitle>
      <View style={styles.layer}>
        <View style={{ flex: 1 }}>
          <Text style={styles.layerLabel}>Salvează traseele mele</Text>
          <Text style={styles.layerHint}>Privat. Folosit doar de Daily Recap, cu acordul tău. Poți șterge oricând.</Text>
        </View>
        <Switch value={consent} onValueChange={onConsent} trackColor={{ true: colors.pink, false: '#333' }} thumbColor="#fff" />
      </View>
      {consent && history && (
        <View style={styles.hist}>
          <Text style={styles.histLine}>
            {(history.distanceM / 1000).toFixed(1).replace('.', ',')} km parcurși · {history.visits.length} locații · {history.activities.length} activități spontane · {history.meetings.length} întâlniri confirmate
          </Text>
          {history.zones.slice(0, 3).map((z) => (
            <Text key={z.zoneId} style={styles.histZone}>
              {z.name} — {fmtMin(z.minutes)}
            </Text>
          ))}
          <Pressable onPress={onClearHistory} style={styles.clear}>
            <Text style={styles.clearText}>Șterge istoricul de azi</Text>
          </Pressable>
        </View>
      )}

      <SectionTitle>Notificări</SectionTitle>
      <Text style={styles.hint}>Alege ce vrei să primești. Autobuzele și aglomerația sunt oprite implicit.</Text>
      {NOTIFICATION_PREFS.map((p) => (
        <View key={p.type} style={styles.layer}>
          <View style={{ flex: 1 }}>
            <Text style={styles.layerLabel}>{p.label}</Text>
            <Text style={styles.layerHint}>{p.hint}</Text>
          </View>
          <Switch
            value={!!notifPrefs[p.type]}
            onValueChange={() => onNotifPref?.(p.type)}
            trackColor={{ true: colors.pink, false: '#333' }}
            thumbColor="#fff"
          />
        </View>
      ))}

      <SectionTitle>Evenimente emise (pentru integrare)</SectionTitle>
      <Text style={styles.hint}>Harta emite evenimentele; sistemul de notificări al echipei le livrează. Fiecare are un deep link.</Text>
      {events.length === 0 && <Text style={styles.histZone}>Niciun eveniment încă.</Text>}
      {events.slice(0, 8).map((e) => (
        <View key={e.id} style={styles.event2}>
          <Text style={styles.eventTitle}>
            {e.clock} · {e.title}
          </Text>
          <Text style={styles.eventBody} numberOfLines={1}>
            {e.body}
          </Text>
          <Text style={styles.eventLink} numberOfLines={1}>
            {e.deepLink}
          </Text>
        </View>
      ))}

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
  swatch: { width: 12, height: 12, borderRadius: 6 },
  hist: { backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: 12, marginTop: 10, gap: 4 },
  histLine: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, lineHeight: 19 },
  histZone: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted },
  clear: { alignSelf: 'flex-start', marginTop: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: '#FF5A5F', paddingHorizontal: 12, paddingVertical: 6 },
  clearText: { fontFamily: fonts.bold, fontSize: 12.5, color: '#FF5A5F' },
  event2: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  eventTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  eventBody: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  eventLink: { fontFamily: fonts.medium, fontSize: 11, color: colors.blue, marginTop: 2 },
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
