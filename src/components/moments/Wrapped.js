// „Seara ta, Wrapped”: rezumatul serii din pozele încărcate la „Momente”, în stil stories.
// Atingi dreapta = mai departe, stânga = înapoi; avansează singur la 5 secunde.
// Locurile, orele și concertele vin din lib/moments.js; pașii, km etc. sunt DEMO (data/moments.js).
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Camera, Footprints, MapPin, Music2, Users, X } from 'lucide-react-native';
import { CONCERTS } from '../../data/concerts';
import { DEMO } from '../../data/demo';
import { placeById } from '../../data/mock';
import { DEMO_MOMENTS, WRAPPED_EXTRAS } from '../../data/moments';
import { toMin } from '../../lib/clock';
import { wrappedFrom } from '../../lib/moments';
import { colors as c, fonts, radius } from '../../theme';

const SLIDE_MS = 5000;
const SLIDES = 5;
const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];

const placeName = (id) => placeById(id)?.name ?? id;

// „1 poză”, „5 poze”, „24 de poze”.
const count = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? 'de ' : ''}${many}`);

// 9840 → „9.840”
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// '2027-07-01' → „1 iulie 2027”
function longDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

// Concertul cu care te chemăm înapoi: primul din zilele următoare; altfel următorul din seara asta.
function nextConcert() {
  return (
    CONCERTS.find((x) => x.date > DEMO.date) ??
    CONCERTS.find((x) => x.date === DEMO.date && x.start && toMin(x.start) > DEMO.now) ??
    CONCERTS[0]
  );
}

function Bar({ state }) {
  const progress = useSharedValue(state === 'done' ? 1 : 0);
  useEffect(() => {
    if (state === 'active') progress.set(withTiming(1, { duration: SLIDE_MS, easing: Easing.linear }));
  }, [state, progress]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
}

function Eyebrow({ children, color = c.pink }) {
  return <Text style={[styles.eyebrow, { color }]}>{children}</Text>;
}

function Cover({ w, hero }) {
  return (
    <View style={styles.fill}>
      <Image source={hero} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.92)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
      <View style={[styles.body, styles.bottom]}>
        <Eyebrow>{longDate(DEMO.date)}</Eyebrow>
        <Text style={styles.huge}>Seara ta{'\n'}la NIBIRU</Text>
        <Text style={styles.lead}>
          {count(w.photos, 'poză', 'poze')} · de la {w.from} la {w.to}
        </Text>
        <Text style={styles.note}>Ai prins momente pe care nu le-a văzut niciun fotograf. Hai să le revedem.</Text>
      </View>
    </View>
  );
}

function Route({ w }) {
  const stops = w.stops.slice(0, 6);
  return (
    <View style={[styles.body, styles.center]}>
      <Eyebrow color={c.blue}>Pe unde ai fost</Eyebrow>
      <Text style={styles.title}>{w.places === 1 ? 'Ai fost într-un loc' : `Ai fost în ${count(w.places, 'loc', 'locuri')}`}</Text>
      <Text style={styles.note}>{w.places > 2 ? 'Nu ai stat pe loc nicio clipă.' : 'Și ai știut exact unde să fii.'}</Text>
      <View style={styles.route}>
        {stops.map((stop, i) => (
          <View key={`${stop.areaId}-${stop.time}`} style={styles.stop}>
            <View style={styles.rail}>
              <View style={[styles.dot, i === stops.length - 1 && styles.dotLast]} />
              {i < stops.length - 1 && <View style={styles.line} />}
            </View>
            <View style={styles.stopText}>
              <Text style={styles.stopTime}>{stop.time}</Text>
              <Text style={styles.stopName} numberOfLines={1}>
                {stop.name}
              </Text>
              <Text style={styles.stopPhotos}>{count(stop.photos, 'poză', 'poze')}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function Concerts({ w, hero, next }) {
  const caught = w.concerts.slice(0, 3);
  return (
    <View style={[styles.body, styles.center]}>
      <Eyebrow>Pe scenă</Eyebrow>
      {caught.length ? (
        <>
          <Text style={styles.title}>{caught.length === 1 ? 'Ai prins un concert' : `Ai prins ${caught.length} concerte`}</Text>
          <Text style={styles.note}>Ai fost acolo, în față. Pozele tale o dovedesc.</Text>
          <View style={styles.concerts}>
            {caught.map((concert) => (
              <View key={concert.id} style={styles.concert}>
                <Image source={concert.photo} style={styles.concertPhoto} contentFit="cover" />
                <View style={styles.concertText}>
                  <Text style={styles.concertArtist} numberOfLines={1}>
                    {concert.artist}
                  </Text>
                  <View style={styles.inline}>
                    <MapPin size={13} color={c.textMuted} />
                    <Text style={styles.concertPlace} numberOfLines={1}>
                      {concert.place}
                    </Text>
                  </View>
                </View>
                <Music2 size={18} color={c.pink} />
              </View>
            ))}
          </View>
        </>
      ) : (
        <>
          <Text style={styles.title}>Seara ta a fost despre locuri</Text>
          <Text style={styles.note}>Scena te așteaptă data viitoare. Următorul concert e deja în program:</Text>
          <View style={styles.concerts}>
            <View style={styles.concert}>
              <Image source={hero} style={styles.concertPhoto} contentFit="cover" />
              <View style={styles.concertText}>
                <Text style={styles.concertArtist} numberOfLines={1}>
                  {next.artist}
                </Text>
                <Text style={styles.concertPlace} numberOfLines={1}>
                  {placeName(next.areaId)} · {next.when}
                </Text>
              </View>
              <Music2 size={18} color={c.pink} />
            </View>
          </View>
        </>
      )}
    </View>
  );
}

function Numbers({ w, photos }) {
  const stats = [
    { icon: Camera, value: String(w.photos), label: w.photos === 1 ? 'poză' : 'poze' },
    { icon: Footprints, value: thousands(WRAPPED_EXTRAS.steps), label: `pași · ${String(WRAPPED_EXTRAS.km).replace('.', ',')} km` },
    { icon: Users, value: String(WRAPPED_EXTRAS.friends), label: 'prieteni cu tine' },
    { icon: Music2, value: WRAPPED_EXTRAS.hours, label: 'de NIBIRU' },
  ];
  return (
    <View style={[styles.body, styles.center]}>
      <Eyebrow color={c.blue}>Seara în cifre</Eyebrow>
      <Text style={styles.title}>O seară plină</Text>
      <View style={styles.grid}>
        {photos.slice(0, 6).map((uri, i) => (
          <Image key={`${uri}-${i}`} source={uri} style={styles.gridPhoto} contentFit="cover" />
        ))}
      </View>
      <View style={styles.stats}>
        {stats.map(({ icon: Icon, value, label }) => (
          <View key={label} style={styles.stat}>
            <Icon size={16} color={c.pink} />
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Again({ next, hero }) {
  return (
    <View style={styles.fill}>
      <Image source={hero} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={18} />
      <View style={[StyleSheet.absoluteFill, styles.dim]} />
      <View style={[styles.body, styles.center]}>
        <Eyebrow>Povestea continuă</Eyebrow>
        <Text style={styles.huge}>Hai să scriem{'\n'}încă o seară</Text>
        <Text style={styles.note}>Aceleași lumini, alți artiști, alte momente pe care doar tu le poți prinde.</Text>
        <View style={styles.next}>
          <Text style={styles.nextLabel}>URMEAZĂ LA NIBIRU</Text>
          <Text style={styles.nextArtist}>{next.artist}</Text>
          <Text style={styles.nextPlace}>
            {placeName(next.areaId)} · {next.when}
          </Text>
        </View>
      </View>
    </View>
  );
}

// Montat doar cât e deschis: fiecare deschidere pornește de la primul slide.
function Slides({ uploads, onClose }) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);

  // Demo first: fără poze proprii, arătăm seara din pozele demo, nu un ecran gol.
  const mine = uploads?.length ? uploads : DEMO_MOMENTS.slice(0, 6);
  const w = wrappedFrom(mine, CONCERTS, placeName);
  const newestFirst = [...mine].sort((a, b) => b.at - a.at).map((m) => m.uri);
  const hero = newestFirst[0];
  const next = nextConcert();

  useEffect(() => {
    if (index >= SLIDES - 1) return undefined; // ultimul slide rămâne pe ecran
    const timer = setTimeout(() => setIndex((i) => Math.min(i + 1, SLIDES - 1)), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index]);

  const back = () => setIndex((i) => Math.max(i - 1, 0));
  const forward = () => (index >= SLIDES - 1 ? onClose() : setIndex(index + 1));

  return (
    <View style={styles.screen}>
      <View style={styles.frame}>
        {index === 0 && <Cover w={w} hero={hero} />}
        {index === 1 && <Route w={w} />}
        {index === 2 && <Concerts w={w} hero={hero} next={next} />}
        {index === 3 && <Numbers w={w} photos={newestFirst} />}
        {index === 4 && <Again next={next} hero={hero} />}

        <View style={styles.taps}>
          <Pressable style={styles.tap} onPress={back} accessibilityLabel="Înapoi" />
          <Pressable style={styles.tap} onPress={forward} accessibilityLabel="Mai departe" />
        </View>

        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 6 }]} pointerEvents="box-none">
          <View style={styles.bars} pointerEvents="none">
            {Array.from({ length: SLIDES }, (_, i) => (
              <Bar key={`${i}-${i === index ? 'active' : i < index ? 'done' : 'todo'}`} state={i === index ? 'active' : i < index ? 'done' : 'todo'} />
            ))}
          </View>
          <View style={styles.headerRow} pointerEvents="box-none">
            <Text style={styles.brand}>NIBIRU · WRAPPED</Text>
            <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityRole="button" accessibilityLabel="Închide">
              <X size={20} color={c.text} />
            </Pressable>
          </View>
        </View>

        {index === SLIDES - 1 && (
          <View style={[styles.cta, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]} pointerEvents="box-none">
            <Pressable onPress={onClose} style={({ pressed }) => [styles.button, pressed && styles.pressed]} accessibilityRole="button">
              <Text style={styles.buttonText}>Ne vedem acolo</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

export default function Wrapped({ visible, onClose, uploads }) {
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {visible && <Slides uploads={uploads} onClose={onClose} />}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.bg, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: 520, backgroundColor: c.bg, overflow: 'hidden' },
  fill: { flex: 1 },
  dim: { backgroundColor: 'rgba(0,0,0,0.72)' },
  body: { flex: 1, paddingHorizontal: 26, paddingTop: 110, paddingBottom: 110 },
  center: { justifyContent: 'center' },
  bottom: { justifyContent: 'flex-end' },

  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  bars: { flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  barFill: { height: 3, borderRadius: 2, backgroundColor: c.text },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  brand: { fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 2, color: c.text },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)' },

  taps: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  tap: { flex: 1 },

  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', marginBottom: 10 },
  huge: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 48, color: c.text, letterSpacing: -1 },
  title: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 39, color: c.text, letterSpacing: -0.6 },
  lead: { fontFamily: fonts.bold, fontSize: 17, color: c.pink, marginTop: 14 },
  note: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: c.textMuted, marginTop: 10 },

  route: { marginTop: 28 },
  stop: { flexDirection: 'row', minHeight: 62 },
  rail: { width: 26, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.blue, marginTop: 5 },
  dotLast: { backgroundColor: c.pink, width: 14, height: 14, borderRadius: 7, marginTop: 4 },
  line: { flex: 1, width: 2, backgroundColor: c.border, marginVertical: 4 },
  stopText: { flex: 1, paddingLeft: 10, paddingBottom: 14 },
  stopTime: { fontFamily: fonts.bold, fontSize: 13, color: c.blue },
  stopName: { fontFamily: fonts.extrabold, fontSize: 19, color: c.text, marginTop: 1 },
  stopPhotos: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted, marginTop: 1 },

  concerts: { marginTop: 26, gap: 12 },
  concert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 10,
    paddingRight: 16,
    borderRadius: radius.md,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  concertPhoto: { width: 76, height: 76, borderRadius: radius.sm, backgroundColor: c.surfaceRaised },
  concertText: { flex: 1 },
  concertArtist: { fontFamily: fonts.extrabold, fontSize: 20, color: c.text },
  concertPlace: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted, flexShrink: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 22 },
  gridPhoto: { width: '31.5%', aspectRatio: 1, borderRadius: radius.sm, backgroundColor: c.surfaceRaised },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  stat: {
    width: '48.5%',
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: 24, color: c.text, marginTop: 6 },
  statLabel: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted, marginTop: 1 },

  next: {
    marginTop: 28,
    padding: 18,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,160,209,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,160,209,0.4)',
  },
  nextLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.6, color: c.pink },
  nextArtist: { fontFamily: fonts.extrabold, fontSize: 28, color: c.text, marginTop: 6 },
  nextPlace: { fontFamily: fonts.medium, fontSize: 15, color: c.textMuted, marginTop: 2 },

  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 26 },
  button: { height: 56, borderRadius: radius.pill, backgroundColor: c.pink, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  buttonText: { fontFamily: fonts.extrabold, fontSize: 17, color: c.onAccent },
});
