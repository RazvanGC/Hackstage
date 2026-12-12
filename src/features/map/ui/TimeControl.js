// Simulatorul temporal pentru demo (spec. §10): play/pause, cronologie 18:00 → 02:00
// cu cele 6 momente ale scenariului, și un "ticker" cu ce se întâmplă acum.
// Toate straturile hărții se actualizează din aceeași stare simulată.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, useTapGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import { ChevronDown, ChevronUp, Info, Pause, Play, Star, TrendingUp } from 'lucide-react-native';
import { SIM } from '../constants';
import { STORY, formatClock } from '../sim/scenario';
import { colors, fonts, radius } from '../../../theme';
import { DemoTag, glass } from './kit';

// Bara compactă "Acum" (implicit): play · ora · momentul · următorul concert favorit.
// Tap pe ea → cronologia completă. Așa harta are cât mai mult spațiu.
function NowBar({ t, playing, onToggle, story, next, onNext, onExpand, style }) {
  return (
    <Pressable onPress={onExpand} style={[styles.now, glass, style]} accessibilityLabel="Deschide cronologia">
      <Pressable onPress={onToggle} style={styles.playSmall} hitSlop={6} accessibilityLabel={playing ? 'Pauză' : 'Pornește simularea'}>
        {playing ? <Pause size={16} color={colors.onAccent} fill={colors.onAccent} /> : <Play size={16} color={colors.onAccent} fill={colors.onAccent} />}
      </Pressable>
      <View style={styles.nowText}>
        <Text style={styles.nowClock}>{formatClock(t)}</Text>
        <Text style={styles.nowStory} numberOfLines={1}>
          {story.short || story.title}
        </Text>
      </View>
      {next ? (
        <Pressable onPress={onNext} style={[styles.nextChip, next.urgent && styles.nextChipUrgent]}>
          <Star size={12} color={next.urgent ? colors.onAccent : colors.pink} fill={next.urgent ? colors.onAccent : 'transparent'} />
          <Text style={[styles.nextText, next.urgent && { color: colors.onAccent }]} numberOfLines={1}>
            {next.text}
          </Text>
        </Pressable>
      ) : null}
      <ChevronUp size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function TimeControl({ t, playing, onToggle, onSeek, story, ticker, onLegend, style, expanded, onExpand, onCollapse, next, onNext }) {
  const [width, setWidth] = useState(1);
  const toT = (x) => Math.max(0, Math.min(1, x / width)) * SIM.endMinute;

  const pan = usePanGesture({ runOnJS: true, minDistance: 2, onUpdate: (e) => onSeek(toT(e.x), false) });
  const tap = useTapGesture({ runOnJS: true, onActivate: (e) => onSeek(toT(e.x), true) });
  const gesture = useSimultaneousGestures(pan, tap);
  if (!expanded) {
    return <NowBar t={t} playing={playing} onToggle={onToggle} story={story} next={next} onNext={onNext} onExpand={onExpand} style={style} />;
  }
  const progress = t / SIM.endMinute;

  return (
    <View style={[styles.card, glass, style]}>
      {ticker ? (
        <View style={styles.ticker}>
          <TrendingUp size={13} color={colors.pink} />
          <Text style={styles.tickerText} numberOfLines={1}>
            {ticker}
          </Text>
        </View>
      ) : null}

      <View style={styles.head}>
        <Pressable onPress={onToggle} style={styles.play} accessibilityLabel={playing ? 'Pauză' : 'Pornește simularea'}>
          {playing ? (
            <Pause size={18} color={colors.onAccent} fill={colors.onAccent} />
          ) : (
            <Play size={18} color={colors.onAccent} fill={colors.onAccent} />
          )}
        </Pressable>
        <View style={styles.titleCol}>
          <View style={styles.titleRow}>
            <Text style={styles.clock}>{formatClock(t)}</Text>
            <DemoTag />
          </View>
          <Text style={styles.story} numberOfLines={1}>
            {story.title}
          </Text>
        </View>
        <Pressable onPress={onLegend} style={styles.legendBtn} hitSlop={8} accessibilityLabel="Legendă">
          <View style={styles.legendBar} />
          <Info size={15} color={colors.textMuted} />
        </Pressable>
        <Pressable onPress={onCollapse} hitSlop={8} accessibilityLabel="Restrânge">
          <ChevronDown size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <GestureDetector gesture={gesture}>
        <View style={styles.trackArea} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          </View>
          {STORY.map((s) => {
            const passed = t >= s.t;
            return (
              <View key={s.t} style={[styles.tick, { left: `${(s.t / SIM.endMinute) * 100}%` }]}>
                <View style={[styles.tickDot, passed && styles.tickDotOn]} />
              </View>
            );
          })}
          <View style={[styles.thumb, { left: `${progress * 100}%` }]} />
        </View>
      </GestureDetector>
      <View style={styles.labels}>
        {['18:00', '20:00', '22:00', '00:00', '02:00'].map((l) => (
          <Text key={l} style={styles.label}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function Legend({ onClose }) {
  const rows = [
    ['#3DDC97', 'Liber'],
    ['#F5D547', 'Activitate moderată'],
    ['#FF9F43', 'Aglomerat'],
    ['#FF5A5F', 'Foarte aglomerat'],
    ['#D7263D', 'Densitate foarte ridicată'],
    ['#8A8494', 'Date indisponibile'],
  ];
  return (
    <Pressable onPress={onClose} style={[styles.legend, glass]}>
      <Text style={styles.legendTitle}>Aglomerație (raportată la capacitatea zonei)</Text>
      {rows.map(([c, l]) => (
        <View key={l} style={styles.legendRow}>
          <View style={[styles.legendSwatch, { backgroundColor: c }]} />
          <Text style={styles.legendText}>{l}</Text>
        </View>
      ))}
      <Text style={[styles.legendTitle, { marginTop: 12 }]}>Timp de așteptare</Text>
      <Text style={styles.legendText}>0–5 min redus · 6–10 moderat · 11–20 lung · 20+ foarte ridicat</Text>
      <Text style={[styles.legendTitle, { marginTop: 12 }]}>Simboluri</Text>
      <Text style={styles.legendText}>▲ zonă în creștere · LIVE activitate acum · pin gri = închis</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  now: {
    height: 60,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 10,
    paddingRight: 14,
    backgroundColor: 'rgba(17,17,17,0.95)',
  },
  playSmall: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.pink, alignItems: 'center', justifyContent: 'center' },
  nowText: { flex: 1, minWidth: 0 },
  nowClock: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text, letterSpacing: -0.2 },
  nowStory: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  nextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    height: 30,
    maxWidth: 128,
  },
  nextChipUrgent: { backgroundColor: colors.pink },
  nextText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.pink, flexShrink: 1 },
  card: { borderRadius: 24, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 },
  ticker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 10,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  tickerText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink, flexShrink: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  play: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clock: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  story: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 1 },
  legendBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6 },
  legendBar: {
    width: 36,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF9F43',
    borderLeftWidth: 12,
    borderLeftColor: '#3DDC97',
    borderRightWidth: 12,
    borderRightColor: '#FF5A5F',
  },
  trackArea: { height: 26, justifyContent: 'center', marginTop: 10, marginHorizontal: 6 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.pink },
  tick: { position: 'absolute', marginLeft: -4, top: 9 },
  tickDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3A3A3A', borderWidth: 1.5, borderColor: '#111' },
  tickDotOn: { backgroundColor: colors.pink },
  thumb: {
    position: 'absolute',
    marginLeft: -9,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.text,
    borderWidth: 3,
    borderColor: colors.pink,
  },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  label: { fontFamily: fonts.medium, fontSize: 10.5, color: colors.textFaint },
  legend: { borderRadius: 20, padding: 14 },
  legendTitle: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text, marginBottom: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2.5 },
  legendSwatch: { width: 14, height: 14, borderRadius: 4 },
  legendText: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
});
