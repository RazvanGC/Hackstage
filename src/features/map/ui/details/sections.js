// Secțiunile din bottom sheet, adaptate categoriei (spec. §07).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Star } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../../theme';
import { CATEGORIES } from '../../data/categories';
import { reviewsFor } from '../../data/reviews';
import { formatClock } from '../../sim/scenario';
import { crowdLevel, TREND_LABEL } from '../../logic/levels';
import { formatDistance, formatMinutes, walkMinutes } from '../../logic/geo';
import { KeyValue, SectionTitle, Tag } from '../kit';

const fmt1 = (n) => n.toFixed(1).replace('.', ',');

// ---------- Scene / muzică ----------
export function LineupSection({ poi, state, zoneState, friendsHere }) {
  const level = crowdLevel(zoneState?.occ);
  return (
    <View>
      <SectionTitle>Program</SectionTitle>
      <View style={styles.nowCard}>
        <Text style={styles.nowLabel}>{state.now ? 'ACUM' : 'ÎN PAUZĂ'}</Text>
        <Text style={styles.nowArtist}>{state.now ? state.now.artist : 'Nicio activitate în acest moment'}</Text>
        {state.now && (
          <Text style={styles.nowMeta}>
            {state.now.genre} · până la {formatClock(state.now.end)}
          </Text>
        )}
      </View>
      {state.next && (
        <View style={styles.nextRow}>
          <Text style={styles.nextTime}>{formatClock(state.next.start)}</Text>
          <Text style={styles.nextArtist} numberOfLines={1}>
            {state.next.artist}
          </Text>
          <Text style={styles.nextGenre}>{state.next.genre}</Text>
        </View>
      )}
      <KeyValue label="Gen muzical" value={poi.details.genre} />
      <KeyValue label="Atmosferă" value={`${level.label} · ${TREND_LABEL[zoneState?.trend || 'stable']}`} valueColor={level.color} />
      <KeyValue label="Prieteni în zonă" value={friendsHere.length ? friendsHere.map((f) => f.name.split(' ')[0]).join(', ') : 'niciunul'} />
      {poi.details.description ? <Text style={styles.desc}>{poi.details.description}</Text> : null}
    </View>
  );
}

// ---------- Toalete (cardul din spec. §06) ----------
export function RestroomSection({ poi, state, distance }) {
  const d = poi.details;
  const statusLabel = { open: 'deschis', closed: 'închis', cleaning: 'în igienizare' }[state.status];
  const supplies = [
    d.supplies.water == null ? 'apă: necunoscut' : d.supplies.water ? 'apă' : 'fără apă',
    d.supplies.soap == null ? 'săpun: necunoscut' : d.supplies.soap ? 'săpun' : 'fără săpun',
  ].join(' și ');
  return (
    <View>
      <SectionTitle right={<Tag label="Date simulate" />}>Toaletă inteligentă</SectionTitle>
      <KeyValue label="Distanță / stare" value={`${formatDistance(distance)} / ${statusLabel}`} />
      <KeyValue
        label="Așteptare / persoane"
        value={state.queue ? `${formatMinutes(state.queue.wait)} / ~${state.queue.people} persoane` : '—'}
      />
      <KeyValue label="Curățenie raportată" value={`${fmt1(state.cleanliness)}/5 · ${state.reports} raportări`} />
      <KeyValue label="Ultima igienizare" value={`Acum ${state.lastCleanedMin} minute · confirmat de personal`} />
      <KeyValue label="Consumabile" value={supplies} />
      <KeyValue label="Accesibilitate" value={d.accessible ? 'Accesibilă' : 'Neaccesibilă scaunelor rulante'} />
      <KeyValue label="Tip" value={d.type} />
      {state.reports < 6 && <Text style={styles.note}>Puține raportări recente — scorul poate fi imprecis.</Text>}
    </View>
  );
}

// ---------- Restaurante / baruri ----------
export function VenueSection({ poi, state, alternative, onSelect }) {
  const d = poi.details;
  return (
    <View>
      <SectionTitle>Detalii</SectionTitle>
      {d.cuisine && <KeyValue label="Bucătărie" value={d.cuisine} />}
      {d.type && <KeyValue label="Tip" value={d.type} />}
      {d.price && <KeyValue label="Preț orientativ" value={d.price} />}
      {state.seatsFree != null && d.seats > 0 && <KeyValue label="Locuri disponibile" value={`~${state.seatsFree} din ${d.seats}`} />}
      {d.hours && <KeyValue label="Program" value={d.hours} />}
      {d.restricted && <KeyValue label="Acces" value={`Restricționat · ${d.restricted}`} valueColor={colors.pink} />}
      {d.description ? <Text style={styles.desc}>{d.description}</Text> : null}
      {alternative && (
        <Pressable onPress={() => onSelect({ type: 'poi', id: alternative.poi.id })} style={styles.altCard}>
          <Text style={styles.altLabel}>ALTERNATIVĂ APROPIATĂ</Text>
          <Text style={styles.altName}>{alternative.poi.name}</Text>
          <Text style={styles.altMeta}>
            {formatMinutes(alternative.wait)} coadă · la {formatDistance(alternative.distance)} de aici
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// ---------- Atracții / sport / gaming ----------
export function AttractionSection({ poi }) {
  const d = poi.details;
  return (
    <View>
      <SectionTitle>Detalii</SectionTitle>
      {d.price && <KeyValue label="Preț" value={d.price} />}
      {d.restrictions && <KeyValue label="Restricții" value={d.restrictions} />}
      <KeyValue label="Stare operațională" value={d.status === 'operational' ? 'Funcționează' : 'Oprit'} valueColor={colors.blue} />
      {d.description ? <Text style={styles.desc}>{d.description}</Text> : null}
    </View>
  );
}

// ---------- Servicii ----------
export function ServiceSection({ poi }) {
  const d = poi.details;
  return (
    <View>
      <SectionTitle>Informații</SectionTitle>
      {d.hours && <KeyValue label="Program" value={d.hours} />}
      {d.restricted && <KeyValue label="Acces" value={`Restricționat · ${d.restricted}`} valueColor={colors.pink} />}
      {poi.virtual && <KeyValue label="Tip" value="Punct sugerat de aplicație" />}
      {d.description ? <Text style={styles.desc}>{d.description}</Text> : null}
    </View>
  );
}

// ---------- Feedback rapid (spec. §07) ----------
const FEEDBACK = {
  default: [
    ['queueLonger', 'Coada e mai mare'],
    ['queueShorter', 'Coada e mai mică'],
    ['closed', 'Locația e închisă'],
    ['crowded', 'E aglomerat'],
    ['problem', 'Există o problemă'],
  ],
  music: [
    ['vibe', 'Atmosfera e foarte bună'],
    ['crowded', 'E aglomerat'],
    ['problem', 'Există o problemă'],
  ],
  wc: [
    ['queueLonger', 'Coada e mai mare'],
    ['needsCleaning', 'Necesită curățenie'],
    ['noSupplies', 'Lipsesc consumabile'],
    ['closed', 'E închisă'],
  ],
};

const FEEDBACK_LABEL = Object.fromEntries(Object.values(FEEDBACK).flat());

export function FeedbackSection({ poi, state, t, onFeedback }) {
  const filter = CATEGORIES[poi.category].filter;
  const options = poi.category === 'wc' ? FEEDBACK.wc : filter === 'music' ? FEEDBACK.music : FEEDBACK.default;
  return (
    <View>
      <SectionTitle>Feedback rapid</SectionTitle>
      <View style={styles.fbWrap}>
        {options.map(([kind, label]) => {
          const sent = state.feedback.some((f) => f.kind === kind);
          return (
            <Pressable
              key={kind}
              onPress={() => !sent && onFeedback(poi.id, kind)}
              style={({ pressed }) => [styles.fbChip, sent && styles.fbChipSent, pressed && { opacity: 0.7 }]}
            >
              {sent && <Check size={13} color={colors.onAccent} />}
              <Text style={[styles.fbText, sent && { color: colors.onAccent }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {state.feedback.length > 0 && (
        <View style={styles.fbList}>
          {state.feedback.map((f) => (
            <Text key={f.id} style={styles.fbItem}>
              • {FEEDBACK_LABEL[f.kind]} — raportat de comunitate (tu), acum {Math.max(0, t - f.t)} min · expiră în{' '}
              {Math.max(0, 30 - (t - f.t))} min
            </Text>
          ))}
          {state.queue?.adjustedByReports && <Text style={styles.note}>Timpul de așteptare include raportările comunității.</Text>}
          {state.reportedClosed && <Text style={styles.note}>Raportat ca închis — neconfirmat de personal.</Text>}
        </View>
      )}
    </View>
  );
}

// ---------- Review-uri ----------
function Stars({ value, size = 13, onChange }) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable key={i} disabled={!onChange} onPress={() => onChange?.(i)} hitSlop={4}>
          <Star size={size} color={colors.pink} fill={i <= Math.round(value) ? colors.pink : 'transparent'} />
        </Pressable>
      ))}
    </View>
  );
}

export function ReviewsSection({ poi }) {
  const [mine, setMine] = useState(0);
  const data = reviewsFor(poi);
  if (!data) return null;
  return (
    <View>
      <SectionTitle right={<Tag label={`${data.count} evaluări · DEMO`} />}>Review-uri</SectionTitle>
      <View style={styles.scoreRow}>
        <Text style={styles.bigScore}>{fmt1(data.average)}</Text>
        <View style={{ flex: 1, gap: 5 }}>
          {data.scores.map((s) => (
            <View key={s.label} style={styles.scoreLine}>
              <Text style={styles.scoreLabel}>{s.label}</Text>
              <View style={styles.scoreTrack}>
                <View style={[styles.scoreFill, { width: `${(s.value / 5) * 100}%` }]} />
              </View>
              <Text style={styles.scoreVal}>{fmt1(s.value)}</Text>
            </View>
          ))}
        </View>
      </View>
      {data.items.map((r) => (
        <View key={r.id} style={styles.review}>
          <View style={styles.reviewHead}>
            <Text style={styles.reviewAuthor}>{r.author}</Text>
            <Stars value={r.rating} size={11} />
            <Text style={styles.reviewAgo}>{r.ago}</Text>
          </View>
          <Text style={styles.reviewText}>{r.text}</Text>
        </View>
      ))}
      <View style={styles.addReview}>
        <Text style={styles.addReviewText}>{mine ? 'Mulțumim! Evaluarea ta a fost salvată local.' : 'Evaluează locația'}</Text>
        <Stars value={mine} size={22} onChange={setMine} />
      </View>
    </View>
  );
}

export function walkLabel(units) {
  return `${formatDistance(units)} · ${formatMinutes(walkMinutes(units))} mers`;
}

const styles = StyleSheet.create({
  desc: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textMuted, marginTop: 12 },
  note: { fontFamily: fonts.medium, fontSize: 12, color: colors.textFaint, marginTop: 8 },
  nowCard: { backgroundColor: colors.pinkDim, borderRadius: radius.md, padding: 14 },
  nowLabel: { fontFamily: fonts.extrabold, fontSize: 11, color: colors.pink, letterSpacing: 1 },
  nowArtist: { fontFamily: fonts.bold, fontSize: 17, color: colors.text, marginTop: 4 },
  nowMeta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  nextTime: { fontFamily: fonts.bold, fontSize: 13, color: colors.blue },
  nextArtist: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  nextGenre: { fontFamily: fonts.medium, fontSize: 12, color: colors.textFaint },
  altCard: {
    marginTop: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(173,226,255,0.25)',
    backgroundColor: colors.blueDim,
    padding: 14,
  },
  altLabel: { fontFamily: fonts.extrabold, fontSize: 10.5, color: colors.blue, letterSpacing: 1 },
  altName: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, marginTop: 4 },
  altMeta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  fbWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fbChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  fbChipSent: { backgroundColor: colors.pink, borderColor: colors.pink },
  fbText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text },
  fbList: { marginTop: 10, gap: 4 },
  fbItem: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, lineHeight: 17 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  bigScore: { fontFamily: fonts.extrabold, fontSize: 40, color: colors.text, letterSpacing: -1 },
  scoreLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scoreLabel: { width: 84, fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  scoreTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  scoreFill: { height: '100%', backgroundColor: colors.pink, borderRadius: 3 },
  scoreVal: { width: 26, fontFamily: fonts.semibold, fontSize: 12, color: colors.text, textAlign: 'right' },
  review: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewAuthor: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  reviewAgo: { fontFamily: fonts.regular, fontSize: 12, color: colors.textFaint, marginLeft: 'auto' },
  reviewText: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.textMuted, marginTop: 4, lineHeight: 19 },
  stars: { flexDirection: 'row', gap: 2 },
  addReview: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  addReviewText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text, flex: 1 },
});
