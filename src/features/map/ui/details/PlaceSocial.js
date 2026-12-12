// Secțiunile „sociale” din foaia unui loc:
//   - ArrivalsForecast: câți oameni au apăsat „Mergi” spre loc și cum va arăta peste câteva minute;
//   - TopStories: cele mai apreciate story-uri de acolo (sau din apropiere).
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Footprints, Heart, Play, TrendingUp } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../../theme';
import { formatMinutes } from '../../logic/geo';
import { useTopStories } from '../../integration/placeStories';
import { Row, SectionTitle, Tag } from '../kit';

const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',')}k` : String(n));

export function ArrivalsForecast({ forecast, onAlternative, alternative }) {
  if (!forecast) return null;
  const { people, arriving, levelNow, levelSoon, occSoon, waitNow, waitSoon, rising, inMin, simulated, mine } = forecast;
  const tone = rising ? levelSoon.color : '#3DDC97';
  const others = mine ? people - 1 : people;
  const who =
    others <= 0
      ? 'Doar tu ai apăsat „Mergi” spre acest loc'
      : `${others} ${others === 1 ? 'persoană a' : 'persoane au'} apăsat „Mergi”${mine ? ' (plus tine)' : ''} · ~${people_(arriving)} pe drum`;
  const levelUp = levelSoon.id !== levelNow.id && occSoon > forecast.occNow;
  const queueUp = waitSoon != null && waitNow != null && waitSoon - waitNow >= 2;
  const body = levelUp
    ? `În ~${inMin} min se va aglomera: ${levelSoon.label.toLowerCase()} (${Math.round(occSoon * 100)}%), acum e ${levelNow.label.toLowerCase()}`
    : queueUp
      ? `În ~${inMin} min coada crește de la ${formatMinutes(waitNow)} la ~${formatMinutes(waitSoon)}`
      : `În ~${inMin} min rămâne ${levelSoon.label.toLowerCase()} (${Math.round(occSoon * 100)}%)`;
  return (
    <View style={[styles.forecast, { borderColor: `${tone}55`, backgroundColor: `${tone}14` }]}>
      <Row style={{ gap: 8 }}>
        <View style={[styles.fIcon, { backgroundColor: `${tone}26` }]}>
          {rising ? <TrendingUp size={16} color={tone} /> : <Footprints size={16} color={tone} />}
        </View>
        <Text style={styles.fTitle} numberOfLines={2}>
          {who}
        </Text>
        {simulated && <Tag label="estimare" />}
      </Row>
      <Text style={styles.fBody}>{body}</Text>
      {rising && alternative && (
        <Pressable onPress={() => onAlternative(alternative)} style={styles.fAlt} accessibilityRole="button">
          <Text style={styles.fAltText} numberOfLines={1}>
            Mergi mai bine la {alternative.poi.name} →
          </Text>
        </Pressable>
      )}
    </View>
  );
}

// „6 oameni”, „24 de oameni” (de la 20 în sus se pune „de”, mai puțin când ultimele două cifre sunt 01–19).
const people_ = (n) => (n === 1 ? '1 om' : `${n} ${n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? 'de ' : ''}oameni`);

export function TopStories({ poi }) {
  const { area, exact, stories } = useTopStories(poi);
  if (!area || stories.length === 0) return null;
  const open = () => router.push({ pathname: '/stage/[id]', params: { id: area.id } });
  return (
    <View style={{ marginTop: 18 }}>
      <SectionTitle>Cele mai apreciate story-uri</SectionTitle>
      <Text style={styles.from}>{exact ? `de la ${area.name}` : `din apropiere · ${area.name}`}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {stories.map((s) => (
          <Pressable key={s.id} onPress={open} style={styles.card} accessibilityLabel={`Story de la ${s.user?.name ?? 'vizitator'}, ${s.score} aprecieri`}>
            <Image source={s.media} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
            <View style={styles.shade} />
            {s.type === 'live' ? (
              <View style={styles.live}>
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            ) : s.type === 'video' ? (
              <View style={styles.play}>
                <Play size={11} color="#fff" fill="#fff" />
              </View>
            ) : null}
            <View style={styles.cardFoot}>
              <Row style={{ gap: 4 }}>
                <Heart size={12} color={colors.pink} fill={colors.pink} />
                <Text style={styles.likes}>{compact(s.score)}</Text>
              </Row>
              <Text style={styles.user} numberOfLines={1}>
                {s.user?.handle ?? s.user?.name ?? ''}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  forecast: { marginTop: 14, borderRadius: radius.md ?? 16, borderWidth: 1, padding: 12 },
  fIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  fTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text },
  fBody: { marginTop: 8, fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  fAlt: { marginTop: 10, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  fAltText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  from: { marginTop: -4, marginBottom: 10, fontFamily: fonts.medium, fontSize: 12.5, color: colors.textFaint },
  strip: { gap: 10, paddingVertical: 2, paddingRight: 8 },
  card: { width: 96, height: 140, borderRadius: 14, overflow: 'hidden', backgroundColor: '#1A1622' },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.18)' },
  live: { position: 'absolute', top: 7, left: 7, backgroundColor: '#FF3B6B', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  liveText: { fontFamily: fonts.bold, fontSize: 9.5, color: '#fff', letterSpacing: 0.4 },
  play: { position: 'absolute', top: 7, right: 7, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  cardFoot: { position: 'absolute', left: 7, right: 7, bottom: 7 },
  likes: { fontFamily: fonts.bold, fontSize: 12, color: '#fff' },
  user: { marginTop: 1, fontFamily: fonts.medium, fontSize: 10.5, color: 'rgba(255,255,255,0.8)' },
});
