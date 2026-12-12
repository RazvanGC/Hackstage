// Căutare + recomandări explicabile (spec. §08–§09). Fără text: arată
// "Pentru tine acum", fiecare cu motivul selecției.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Check, ChevronRight, MapPin, Search, Sparkles, X } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../theme';
import { CATEGORIES } from '../data/categories';
import { search } from '../logic/search';
import { buildRecommendations } from '../logic/recommendations';
import { dist, formatDistance } from '../logic/geo';
import { interpret, answer } from '../integration/demoAssistant';
import { CategoryIcon, DemoTag, IconBadge, PrimaryButton, RoundButton, Row } from './kit';

const EXAMPLES = ['Unde se pune house?', 'Unde se pune latino?', 'Toaletă accesibilă', 'Unde e Ioana?', 'Când vine autobuzul?', 'Mi-e foame'];

// Asistentul DEMO (integration/demoAssistant.js) apelează acțiunile hărții
// (integration/assistantActions.js), exact cum le-ar apela AI-ul echipei.
function AssistantCard({ question, getActions, onFocus }) {
  const [state, setState] = useState(null); // { reply, confirming, done }
  const ask = () => {
    const actions = getActions();
    const { action, args } = interpret(question);
    const result = actions.requiresConfirmation(action) ? args : actions.invoke(action, args);
    setState({ reply: answer(action, result), confirming: null, done: null });
  };
  const run = (p) => {
    getActions().invoke(p.action, p.args);
    setState((s) => ({ ...s, confirming: null, done: p.label }));
  };
  if (!state) {
    return (
      <Pressable onPress={ask} style={({ pressed }) => [styles.ask, pressed && { opacity: 0.8 }]}>
        <Sparkles size={17} color={colors.pink} />
        <Text style={styles.askText} numberOfLines={2}>
          Întreabă harta: „{question}”
        </Text>
        <DemoTag />
      </Pressable>
    );
  }
  const { reply } = state;
  return (
    <View style={styles.answer}>
      <Row>
        <Sparkles size={16} color={colors.pink} />
        <Text style={styles.answerText}>{reply.text}</Text>
      </Row>
      <Row style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
        {reply.focus && <PrimaryButton label="Arată pe hartă" tone="ghost" onPress={() => onFocus(reply.focus)} />}
        {reply.proposals.map((p) =>
          state.done === p.label ? (
            <Row key={p.label}>
              <Check size={16} color="#3DDC97" />
              <Text style={styles.doneText}>Pornit</Text>
            </Row>
          ) : (
            <PrimaryButton key={p.label} label={p.label} onPress={() => (p.confirm ? setState((s) => ({ ...s, confirming: p })) : run(p))} />
          )
        )}
      </Row>
      {state.confirming && (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>Confirmi: {state.confirming.label.toLowerCase()}?</Text>
          <Row style={{ gap: 8, marginTop: 8 }}>
            <PrimaryButton label="Da" onPress={() => run(state.confirming)} />
            <PrimaryButton label="Nu" tone="ghost" onPress={() => setState((s) => ({ ...s, confirming: null }))} />
          </Row>
        </View>
      )}
      <Text style={styles.assistNote}>Asistent demonstrativ: rulează acțiunile pe care le va folosi AI-ul echipei (inclusiv modele locale).</Text>
    </View>
  );
}

function ResultRow({ item, snapshot, onPress }) {
  let icon = 'info';
  let color = colors.blue;
  let title = '';
  let sub = '';
  if (item.type === 'poi') {
    const cat = CATEGORIES[item.poi.category];
    const q = snapshot.pois[item.poi.id].queue;
    icon = cat.icon;
    color = cat.color;
    title = item.poi.name;
    sub = `${cat.label} · ${formatDistance(dist(snapshot.me, item.poi))}${q ? ` · ${Math.round(q.wait)} min coadă` : ''}`;
  } else if (item.type === 'friend') {
    icon = 'users';
    color = item.friend.color;
    title = item.friend.name;
    sub = item.friend.sharing ? `Prieten · ${formatDistance(dist(snapshot.me, item.friend))}` : 'Partajare oprită';
  } else {
    icon = 'trees';
    color = '#3DDC97';
    title = item.zone.name;
    sub = 'Zonă';
  }
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <IconBadge icon={icon} color={color} size={38} iconSize={18} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
}

export default function SearchPanel({ top, snapshot, onClose, onPick, getActions }) {
  const [q, setQ] = useState('');
  const results = useMemo(() => search(q, snapshot), [q, snapshot]);
  const recs = useMemo(() => buildRecommendations(snapshot), [snapshot]);

  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} style={[styles.overlay, { paddingTop: top + 6 }]}>
      <View style={styles.bar}>
        <View style={styles.input}>
          <Search size={18} color={colors.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            autoFocus
            placeholder="Caută locații, prieteni, mâncare…"
            placeholderTextColor={colors.textFaint}
            style={styles.text}
            returnKeyType="search"
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <RoundButton onPress={onClose} label="Închide căutarea">
          <X size={19} color={colors.text} />
        </RoundButton>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
        {q && getActions ? <AssistantCard key={q} question={q} getActions={getActions} onFocus={onPick} /> : null}
        {!q && getActions ? (
          <View style={styles.examples}>
            {EXAMPLES.map((e) => (
              <Pressable key={e} onPress={() => setQ(e)} style={styles.example}>
                <Text style={styles.exampleText}>{e}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {q ? (
          results.length ? (
            results.map((r) => <ResultRow key={`${r.type}-${r.id}`} item={r} snapshot={snapshot} onPress={() => onPick(r)} />)
          ) : (
            <Text style={styles.empty}>
              {getActions
                ? `Niciun loc sau prieten pentru „${q}”. Poți întreba harta, mai sus.`
                : `Niciun rezultat pentru „${q}”.`}
            </Text>
          )
        ) : (
          <View>
            <View style={styles.recHead}>
              <Text style={styles.section}>Pentru tine acum</Text>
              <DemoTag />
            </View>
            <Text style={styles.recHint}>Recomandări pe baza cozilor, distanței, aglomerației și a prietenilor. Vezi motivul fiecăreia.</Text>
            {recs.map((r) => (
              <Pressable
                key={r.id}
                disabled={!r.target}
                onPress={() => r.target && onPick(r.target)}
                style={({ pressed }) => [styles.rec, pressed && { opacity: 0.75 }]}
              >
                <View style={styles.recIcon}>
                  <CategoryIcon icon={r.icon} size={18} color={colors.pink} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.recSub}>{r.subtitle}</Text>
                  <Text style={styles.recTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <View style={styles.reason}>
                    <MapPin size={11} color={colors.blue} />
                    <Text style={styles.reasonText} numberOfLines={2}>
                      De ce: {r.reason}
                    </Text>
                  </View>
                </View>
                <ChevronRight size={18} color={colors.textFaint} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.94)' },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.pinkDim, borderRadius: radius.md, padding: 14, marginBottom: 10 },
  askText: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  answer: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.pink, borderRadius: radius.md, padding: 14, marginBottom: 12 },
  answerText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.text, lineHeight: 20 },
  doneText: { fontFamily: fonts.bold, fontSize: 13, color: '#3DDC97', marginLeft: 4 },
  confirm: { marginTop: 10, backgroundColor: colors.surfaceRaised, borderRadius: radius.sm, padding: 10 },
  confirmText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  assistNote: { fontFamily: fonts.regular, fontSize: 11, color: colors.textFaint, marginTop: 10 },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  example: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  exampleText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.textMuted },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  input: {
    flex: 1,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  text: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text, outlineStyle: 'none' },
  list: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 120 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  empty: { fontFamily: fonts.medium, fontSize: 14, color: colors.textFaint, textAlign: 'center', marginTop: 40 },
  recHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.text },
  recHint: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 10, lineHeight: 19 },
  rec: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    marginTop: 10,
  },
  recIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.pinkDim, alignItems: 'center', justifyContent: 'center' },
  recSub: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.pink, letterSpacing: 0.2 },
  recTitle: { fontFamily: fonts.bold, fontSize: 15.5, color: colors.text, marginTop: 1 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  reasonText: { fontFamily: fonts.medium, fontSize: 12, color: colors.blue, flex: 1 },
});
