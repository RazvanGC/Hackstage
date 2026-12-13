// „Momente”: oamenii încarcă pozele făcute în seara asta, iar aplicația le potrivește singură
// cu artistul și scena (după locul și ora pozei). Vizitatorii doar încarcă și își primesc
// „Wrapped”-ul serii; albumele sortate le văd doar organizatorii. DEMO: totul rămâne pe telefon,
// iar locul și ora pozelor sunt simulate (vezi data/moments.js).
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { Camera, Check, ChevronRight, Download, Images, Sparkles, X } from 'lucide-react-native';
import Wrapped from '../components/moments/Wrapped';
import { Label } from '../components/ProfileUI';
import { useAuth } from '../context/AuthContext';
import { CONCERTS } from '../data/concerts';
import { placeById } from '../data/mock';
import { DEMO_MOMENTS, DEMO_UPLOADS } from '../data/moments';
import { groupMoments, momentTag } from '../lib/moments';
import { closeScreen } from '../lib/nav';
import { addUploads, useUploads } from '../state/moments';
import { colors as c, fonts } from '../theme';

const placeName = (id) => placeById(id)?.name ?? 'Nibiru';
const SEGMENTS = [
  { id: 'all', label: 'Toate' },
  { id: 'concert', label: 'Concerte' },
  { id: 'place', label: 'Locuri' },
];

function Tile({ moment, size, tag }) {
  return (
    <View style={[styles.tile, { width: size, height: size }]}>
      <Image source={{ uri: moment.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.82)']} style={styles.tileShade} />
      <View style={styles.tileText}>
        <Label style={styles.tileTitle} numberOfLines={1}>{tag.title}</Label>
        <Label style={styles.tileTime}>{tag.time}</Label>
      </View>
      {moment.mine && tag.concert && (
        <View style={styles.tileBadge}>
          <Sparkles color={c.onAccent} size={11} strokeWidth={2.4} />
        </View>
      )}
    </View>
  );
}

// Ce vede oricine: încarcă poze, le vede etichetate, își deschide „Wrapped”-ul.
function Mine({ uploads, size, canSeeGallery, openGallery }) {
  const [busy, setBusy] = useState(false);
  const [sorting, setSorting] = useState(0);
  const [wrapped, setWrapped] = useState(false);

  function add(uris) {
    if (!uris.length) return;
    setSorting(uris.length);
    // O clipă de „sortare”, ca să se vadă ce face aplicația cu pozele.
    setTimeout(() => {
      addUploads(uris);
      setSorting(0);
    }, 1100);
  }

  async function pick() {
    setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 12,
        quality: 0.7,
      });
      if (!result.canceled && result.assets?.length) add(result.assets.map((a) => a.uri));
    } catch (e) {
      // Demo first: fără galerie (simulator, browser vechi) mergem mai departe cu pozele demo.
      console.warn('[moments] galeria nu s-a deschis, folosim poze demo:', e?.message ?? e);
      addDemo();
    } finally {
      setBusy(false);
    }
  }

  function addDemo() {
    add(Array.from({ length: 6 }, (_, i) => DEMO_UPLOADS[(uploads.length + i) % DEMO_UPLOADS.length]));
  }

  const matched = uploads.filter((m) => momentTag(m, CONCERTS, placeName).concert).length;

  return (
    <>
      <LinearGradient colors={['rgba(255,160,209,0.20)', 'rgba(173,226,255,0.08)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Label style={styles.eyebrow}>FOTOGRAF PENTRU O SEARĂ</Label>
        <Label style={styles.heroTitle}>Fotografii nu pot fi peste tot. Tu ești.</Label>
        <Label style={styles.heroText}>
          Cele mai bune momente se întâmplă în mulțime. Încarcă pozele din seara asta: le potrivim singuri cu artistul și
          scena, după locul și ora la care au fost făcute, iar echipa Nibiru le primește gata sortate.
        </Label>
        <Pressable accessibilityRole="button" disabled={busy || !!sorting} onPress={pick} style={({ pressed }) => [styles.cta, (pressed || busy) && styles.pressed]}>
          <Camera color={c.onAccent} size={19} strokeWidth={2.2} />
          <Label style={styles.ctaText}>{uploads.length ? 'Încarcă și alte poze' : 'Încarcă poze'}</Label>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!!sorting} onPress={addDemo} style={styles.ghost}>
          <Label style={styles.ghostText}>Nu ai poze la îndemână? Încearcă cu poze demo</Label>
        </Pressable>
      </LinearGradient>

      {!!sorting && (
        <View style={styles.sorting}>
          <Sparkles color={c.pink} size={18} />
          <Label style={styles.sortingText}>
            Potrivim {sorting} {sorting === 1 ? 'poză' : 'poze'} cu scena și ora…
          </Label>
        </View>
      )}

      {!!uploads.length && (
        <>
          <Pressable accessibilityRole="button" onPress={() => setWrapped(true)} style={({ pressed }) => [pressed && styles.pressed]}>
            <LinearGradient colors={[c.pink, c.blue]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.wrapped}>
              <View style={{ flex: 1, gap: 3 }}>
                <Label style={styles.wrappedEyebrow}>NOU · DOAR PENTRU TINE</Label>
                <Label style={styles.wrappedTitle}>Seara ta, Wrapped</Label>
                <Label style={styles.wrappedText}>Pe unde ai fost, ce ai prins și ce urmează.</Label>
              </View>
              <ChevronRight color={c.onAccent} size={24} strokeWidth={2.4} />
            </LinearGradient>
          </Pressable>

          <View style={styles.between}>
            <Label style={styles.heading}>Pozele tale</Label>
            <Label style={styles.muted}>
              {uploads.length} {uploads.length === 1 ? 'poză' : 'poze'}
              {matched ? ` · ${matched} la concert` : ''}
            </Label>
          </View>
          <View style={styles.grid}>
            {[...uploads].reverse().map((m) => (
              <Tile key={m.id} moment={m} size={size} tag={momentTag(m, CONCERTS, placeName)} />
            ))}
          </View>
          <View style={styles.note}>
            <Check color={c.blue} size={16} strokeWidth={2.4} />
            <Label style={styles.noteText}>Trimise echipei Nibiru. Dacă una ajunge în albumul oficial, te anunțăm.</Label>
          </View>
        </>
      )}

      {canSeeGallery && (
        <Pressable accessibilityRole="button" onPress={openGallery} style={({ pressed }) => [styles.orgLink, pressed && styles.pressed]}>
          <Images color={c.blue} size={20} strokeWidth={1.8} />
          <View style={{ flex: 1 }}>
            <Label style={styles.orgTitle}>Momente de la public</Label>
            <Label style={styles.muted}>Doar pentru organizatori · albume sortate automat</Label>
          </View>
          <ChevronRight color={c.textMuted} size={17} />
        </Pressable>
      )}

      <Wrapped visible={wrapped} onClose={() => setWrapped(false)} uploads={uploads} />
    </>
  );
}

// Ce văd organizatorii: toate pozele publicului, grupate pe concerte și locuri.
function Gallery({ uploads }) {
  const [segment, setSegment] = useState('all');
  const [sent, setSent] = useState([]);
  const all = [...DEMO_MOMENTS, ...uploads];
  const albums = groupMoments(all, CONCERTS, placeName);
  const shown = albums.filter((a) => segment === 'all' || a.kind === segment);
  const people = new Set(all.map((m) => m.user)).size;

  return (
    <>
      <View style={styles.stats}>
        {[
          [all.length, 'poze'],
          [people, 'oameni'],
          [albums.length, 'albume'],
        ].map(([value, label]) => (
          <View key={label} style={styles.stat}>
            <Label style={styles.statValue}>{value}</Label>
            <Label style={styles.muted}>{label}</Label>
          </View>
        ))}
      </View>
      <Label style={styles.muted}>
        Fiecare poză e pusă singură în albumul artistului care era pe scenă acolo, la ora aceea. Restul rămân pe locuri.
      </Label>
      <View style={styles.segments}>
        {SEGMENTS.map((sg) => (
          <Pressable key={sg.id} accessibilityRole="button" onPress={() => setSegment(sg.id)} style={[styles.segment, segment === sg.id && styles.segmentOn]}>
            <Label style={[styles.segmentText, segment === sg.id && { color: c.onAccent }]}>{sg.label}</Label>
          </Pressable>
        ))}
      </View>

      {shown.map((album) => {
        const done = sent.includes(album.key);
        return (
          <View key={album.key} style={styles.album}>
            <View style={styles.albumHead}>
              <View style={{ flex: 1, gap: 2 }}>
                <Label style={[styles.kind, album.kind === 'place' && { color: c.blue }]}>{album.kind === 'concert' ? 'CONCERT' : 'LOC'}</Label>
                <Label style={styles.albumTitle} numberOfLines={1}>{album.title}</Label>
                <Label style={styles.muted} numberOfLines={1}>{album.subtitle}</Label>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Label style={styles.count}>{album.moments.length}</Label>
                <Label style={styles.muted}>
                  {album.people} {album.people === 1 ? 'om' : 'oameni'}
                </Label>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
              {album.moments.map((m) => (
                <View key={m.id} style={styles.shot}>
                  <Image source={{ uri: m.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                  <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.tileShade} />
                  <View style={styles.tileText}>
                    <Label style={styles.tileTitle} numberOfLines={1}>{m.mine ? 'încărcată acum' : m.handle}</Label>
                    <Label style={styles.tileTime}>{momentTag(m, CONCERTS, placeName).time}</Label>
                  </View>
                  {m.mine && <View style={styles.newDot} />}
                </View>
              ))}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSent((keys) => (done ? keys : [...keys, album.key]))}
              style={({ pressed }) => [styles.export, done && styles.exportDone, pressed && styles.pressed]}
            >
              {done ? <Check color={c.blue} size={16} strokeWidth={2.4} /> : <Download color={c.text} size={16} strokeWidth={2} />}
              <Label style={[styles.exportText, done && { color: c.blue }]}>{done ? 'Trimis echipei foto' : 'Exportă albumul'}</Label>
            </Pressable>
          </View>
        );
      })}
    </>
  );
}

export default function Moments() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams();
  const { user, guest } = useAuth();
  const uploads = useUploads();
  // Albumele sunt ale organizatorilor; în demo le lăsăm deschise ca să poată fi arătate.
  const canSeeGallery = user?.role === 'organizer' || !!user?.demo || !!guest || __DEV__;
  const [view, setView] = useState(params.view === 'organizer' && canSeeGallery ? 'organizer' : 'mine');
  const organizer = view === 'organizer';
  const size = Math.floor((Math.min(width, 560) - 32 - 12) / 3);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <View style={{ flex: 1 }}>
          <Label style={styles.title}>{organizer ? 'Momente de la public' : 'Momentele tale'}</Label>
          {organizer && <Label style={styles.muted}>Organizatori · date demo</Label>}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Închide"
          hitSlop={8}
          onPress={() => (organizer && params.view !== 'organizer' ? setView('mine') : closeScreen())}
          style={styles.close}
        >
          <X color={c.text} size={20} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        {organizer ? (
          <Gallery uploads={uploads} />
        ) : (
          <Mine uploads={uploads} size={size} canSeeGallery={canSeeGallery} openGallery={() => setView('organizer')} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.bg },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 56, gap: 12 },
  title: { fontFamily: fonts.extrabold, fontSize: 22 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  pressed: { opacity: 0.7 },
  muted: { color: c.textMuted, fontSize: 13 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  heading: { fontFamily: fonts.extrabold, fontSize: 18 },

  hero: { borderRadius: 24, padding: 20, gap: 10, borderWidth: 1, borderColor: c.border },
  eyebrow: { color: c.pink, fontFamily: fonts.extrabold, fontSize: 12, letterSpacing: 1.2 },
  heroTitle: { fontFamily: fonts.extrabold, fontSize: 27, lineHeight: 32 },
  heroText: { color: c.textMuted, fontSize: 14, lineHeight: 21 },
  cta: { marginTop: 6, minHeight: 52, borderRadius: 26, backgroundColor: c.pink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  ctaText: { color: c.onAccent, fontFamily: fonts.extrabold, fontSize: 16 },
  ghost: { minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: c.blue, fontFamily: fonts.bold, fontSize: 13 },

  sorting: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.surface, borderRadius: 16, padding: 14 },
  sortingText: { fontFamily: fonts.bold, fontSize: 14 },

  wrapped: { borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  wrappedEyebrow: { color: c.onAccent, fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 1.1, opacity: 0.7 },
  wrappedTitle: { color: c.onAccent, fontFamily: fonts.extrabold, fontSize: 23 },
  wrappedText: { color: c.onAccent, fontSize: 13, opacity: 0.8 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tile: { borderRadius: 14, overflow: 'hidden', backgroundColor: c.surfaceRaised },
  tileShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  tileText: { position: 'absolute', left: 8, right: 8, bottom: 7 },
  tileTitle: { fontFamily: fonts.extrabold, fontSize: 12 },
  tileTime: { color: c.textMuted, fontSize: 11 },
  tileBadge: { position: 'absolute', top: 7, right: 7, width: 22, height: 22, borderRadius: 11, backgroundColor: c.pink, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { flex: 1, color: c.textMuted, fontSize: 13 },

  orgLink: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.surface, borderRadius: 20, paddingHorizontal: 16, minHeight: 64 },
  orgTitle: { fontFamily: fonts.bold, fontSize: 15 },

  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: c.surface, borderRadius: 18, paddingVertical: 14, alignItems: 'center' },
  statValue: { fontFamily: fonts.extrabold, fontSize: 26 },
  segments: { flexDirection: 'row', gap: 8 },
  segment: { paddingHorizontal: 16, minHeight: 38, borderRadius: 19, backgroundColor: c.surfaceRaised, justifyContent: 'center' },
  segmentOn: { backgroundColor: c.pink },
  segmentText: { fontFamily: fonts.bold, fontSize: 14 },

  album: { backgroundColor: c.surface, borderRadius: 22, paddingVertical: 16, gap: 12 },
  albumHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  kind: { color: c.pink, fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 1.1 },
  albumTitle: { fontFamily: fonts.extrabold, fontSize: 19 },
  count: { fontFamily: fonts.extrabold, fontSize: 22 },
  strip: { paddingHorizontal: 16, gap: 8 },
  shot: { width: 118, height: 150, borderRadius: 14, overflow: 'hidden', backgroundColor: c.surfaceRaised },
  newDot: { position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: c.pink },
  export: { marginHorizontal: 16, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: c.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  exportDone: { borderColor: c.blueDim, backgroundColor: c.blueDim },
  exportText: { fontFamily: fonts.bold, fontSize: 14 },
});
