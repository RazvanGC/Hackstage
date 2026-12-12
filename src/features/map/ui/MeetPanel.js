// Cardul sesiunii Smart Meet / navigare (spec. 2.0 §7 "Interfața în timpul sesiunii").
// Afișează pozițiile, direcția, distanța și ETA fiecăruia, progresul individual,
// ultima actualizare (pozițiile vechi sunt marcate explicit), punctul comun cu
// versiunea lui, motivul alegerii (tabelul T(P) = max) și jurnalul recalculărilor.
// Rândul DEMO declanșează scenariile de test din spec. §8.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { ChevronDown, Flag, TriangleAlert, WifiOff, X } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../theme';
import { MEET_MODES } from '../logic/meet';
import { formatDistance, formatMinutes } from '../logic/geo';
import { Chip, DemoTag, glass, PrimaryButton, RoundButton, Row } from './kit';

const STATE = {
  inviting: { label: 'Invitație trimisă', color: '#F5D547' },
  active: { label: 'Activ', color: '#3DDC97' },
  near: { label: 'Aproape', color: '#FF5FB4' },
  met: { label: 'Întâlnire confirmată', color: '#3DDC97' },
  arrived: { label: 'Ai ajuns', color: '#3DDC97' },
  cancelled: { label: 'Anulat', color: '#8A8494' },
};

const STATUS = { invited: 'Invitat', moving: 'Se deplasează', stopped: 'Oprit', arrived: 'A ajuns' };
const min = (s) => formatMinutes(s / 60);

export default function MeetPanel({ session, participants, onCancel, onConfirm, onDeviate, onCrowd, onSignal, onAlternative, style }) {
  const [why, setWhy] = useState(false);
  const { height } = useWindowDimensions();
  const st = STATE[session.state];
  const isNav = session.kind === 'nav';
  const friends = participants.filter((p) => !p.isMe);
  const mode = MEET_MODES.find((m) => m.id === session.mode);

  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(160)} style={[styles.card, glass, style]}>
      <Row>
        <View style={{ flex: 1 }}>
          <Row>
            <Text style={styles.title}>{isNav ? 'Navigare' : friends.length > 1 ? 'Group Meet' : 'Smart Meet'}</Text>
            <View style={[styles.state, { backgroundColor: `${st.color}22` }]}>
              <Text style={[styles.stateText, { color: st.color }]}>{st.label}</Text>
            </View>
            <DemoTag />
          </Row>
          {!isNav && <Text style={styles.mode}>{mode?.label}</Text>}
        </View>
        <RoundButton onPress={onCancel} size={34} label="Închide sesiunea">
          <X size={17} color={colors.text} />
        </RoundButton>
      </Row>

      {session.dest && (
        <Row style={styles.dest}>
          <Flag size={15} color="#F5D547" />
          <Text style={styles.destText} numberOfLines={1}>
            {session.dest.label}
            {!isNav && <Text style={styles.version}>  · v{session.dest.version}{session.dest.fixed ? ' · fix' : ''}</Text>}
          </Text>
          <Text style={styles.eta}>{session.state === 'inviting' ? '…' : session.eta != null ? min(session.eta) : '—'}</Text>
        </Row>
      )}
      {session.warning && (
        <Row style={styles.warn}>
          <TriangleAlert size={14} color="#F5D547" />
          <Text style={styles.warnText}>{session.warning}</Text>
        </Row>
      )}
      {session.needsAlternative && onAlternative && (
        <Pressable onPress={onAlternative} style={styles.altBtn} accessibilityRole="button">
          <Text style={styles.altText}>Mută la cel mai apropiat punct liniștit</Text>
        </Pressable>
      )}

      {/* lista participanților + tabelul "de ce" se derulează: panoul nu acoperă harta */}
      <ScrollView style={{ maxHeight: height * 0.34 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>

      {participants.map((p) => (
        <View key={p.id} style={styles.person}>
          <View style={[styles.avatar, { backgroundColor: p.isMe ? '#2F8CFF' : p.color }]}>
            <Text style={[styles.initials, p.isMe && { color: '#fff' }]}>{p.initials}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Row>
              <Text style={styles.name}>{p.name.split(' ')[0]}</Text>
              <Text style={styles.status}>{p.stale ? `Poziție veche · ${p.lastFixAgo} s` : STATUS[p.status]}</Text>
              {p.stale && <WifiOff size={12} color="#F5D547" />}
            </Row>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round(p.progress * 100)}%`, backgroundColor: p.isMe ? '#2F8CFF' : p.color }]} />
            </View>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.left}>{p.status === 'arrived' ? '✓' : formatDistance(p.remainingUnits)}</Text>
            <Text style={styles.leftSub}>{p.status === 'arrived' ? 'ajuns' : min(p.remainingSec)}</Text>
          </View>
        </View>
      ))}

      {!isNav && session.candidates.length > 0 && (
        <Pressable onPress={() => setWhy((v) => !v)} style={styles.whyBtn}>
          <Text style={styles.whyText}>De ce acest punct? T(P) = max(timpi)</Text>
          <ChevronDown size={15} color={colors.textMuted} style={why && { transform: [{ rotate: '180deg' }] }} />
        </Pressable>
      )}
      {why && (
        <View style={styles.table}>
          <Row style={styles.trHead}>
            <Text style={[styles.th, { flex: 2 }]}>Punct</Text>
            {participants.filter((p) => p.active).map((p) => (
              <Text key={p.id} style={styles.th}>
                {p.isMe ? 'Tu' : p.name.split(' ')[0]}
              </Text>
            ))}
            <Text style={styles.th}>Întâlnire</Text>
          </Row>
          {session.candidates.map((c) => {
            const best = c.nodeId === session.dest?.nodeId;
            return (
              <Row key={c.nodeId} style={[styles.tr, best && styles.trBest]}>
                <Text style={[styles.td, { flex: 2 }]} numberOfLines={1}>
                  {c.label}
                </Text>
                {c.times.map((x, i) => (
                  <Text key={i} style={styles.td}>
                    {Math.ceil(x / 60)} min
                  </Text>
                ))}
                <Text style={[styles.td, best && { color: colors.pink }]}>{Math.ceil(c.T / 60)} min{best ? ' ✓' : ''}</Text>
              </Row>
            );
          })}
          <Text style={styles.tableNote}>La timpi apropiați se preferă repere clare, mai puțin aglomerate și stabile.</Text>
        </View>
      )}

      </ScrollView>

      {session.log.slice(0, 2).map((l, i) => (
        <Text key={`${l.sec}-${i}`} style={[styles.log, i > 0 && { opacity: 0.6 }]} numberOfLines={1}>
          {l.text}
        </Text>
      ))}

      {(session.state === 'near' || session.state === 'arrived') && !isNav && (
        <PrimaryButton label="Confirmă întâlnirea" onPress={onConfirm} />
      )}

      {session.state !== 'inviting' && !['met', 'cancelled', 'arrived'].includes(session.state) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.demo}>
          <Text style={styles.demoLabel}>DEMO:</Text>
          {friends[0] && <Chip label={`${friends[0].name.split(' ')[0]} schimbă aleea`} onPress={() => onDeviate(friends[0].id)} />}
          {isNav && <Chip label="Mă abat de la rută" onPress={() => onDeviate('me')} />}
          <Chip label="Aglomerație la destinație" onPress={onCrowd} />
          {friends[0] && <Chip label="Semnal pierdut" onPress={() => onSignal(friends[0].id)} />}
        </ScrollView>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  altBtn: {
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(245,213,71,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245,213,71,0.4)',
  },
  altText: { fontFamily: fonts.semibold, fontSize: 13, color: '#F5D547' },
  card: { borderRadius: 24, padding: 14, gap: 8 },
  title: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.text },
  mode: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  state: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  stateText: { fontFamily: fonts.bold, fontSize: 10.5 },
  dest: { backgroundColor: 'rgba(245,213,71,0.1)', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 8 },
  destText: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  version: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  eta: { fontFamily: fonts.extrabold, fontSize: 15, color: '#F5D547' },
  warn: { alignItems: 'flex-start' },
  warnText: { flex: 1, fontFamily: fonts.medium, fontSize: 12, color: '#F5D547', lineHeight: 16 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  initials: { fontFamily: fonts.extrabold, fontSize: 11, color: colors.onAccent },
  name: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  status: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  track: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', marginTop: 5, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  left: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.text },
  leftSub: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  whyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  whyText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMuted },
  table: { backgroundColor: colors.surfaceRaised, borderRadius: radius.sm, padding: 8 },
  trHead: { paddingBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { flex: 1, fontFamily: fonts.bold, fontSize: 11, color: colors.textMuted },
  tr: { paddingVertical: 5 },
  trBest: { backgroundColor: colors.pinkDim, borderRadius: 6 },
  td: { flex: 1, fontFamily: fonts.medium, fontSize: 12, color: colors.text },
  tableNote: { fontFamily: fonts.regular, fontSize: 11, color: colors.textFaint, marginTop: 4 },
  log: { fontFamily: fonts.medium, fontSize: 12, color: colors.blue },
  demo: { gap: 6, alignItems: 'center', paddingTop: 2 },
  demoLabel: { fontFamily: fonts.extrabold, fontSize: 10.5, color: colors.textFaint, letterSpacing: 0.6 },
});
