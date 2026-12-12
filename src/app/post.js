<<<<<<< Updated upstream
// Opened by the "+" button. Record a short preview (max 15 s), check it,
// the area comes from GPS (or pick it by hand), add a caption, upload.
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, MapPin, RotateCcw, Send, SwitchCamera, X } from 'lucide-react-native';
import { AREAS, areaById } from '../data/mock';
import { enableBackgroundTracking, startLocationTracking, useLocationStatus } from '../services/location';
import { MAX_CAPTION, MAX_PREVIEW_SECONDS, MIN_PREVIEW_SECONDS, PREVIEW_TTL_MIN, uploadPreview } from '../services/previews';
import { isSupabaseConfigured } from '../lib/supabase';
import { colors, fonts, radius, space } from '../theme';

const fmt = (s) => `0:${String(Math.round(s)).padStart(2, '0')}`;

export default function PostScreen() {
  const [clip, setClip] = useState(null); // { uri, thumb, durationS }
  return clip ? (
    <Review clip={clip} onRetake={() => setClip(null)} />
  ) : (
    <Recorder onDone={setClip} />
  );
}

// ---- 1. Recording -------------------------------------------------------------
function Recorder({ onDone }) {
  const insets = useSafeAreaInsets();
  const cam = useRef(null);
  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const [facing, setFacing] = useState('back');
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [hint, setHint] = useState(null);
  const startedAt = useRef(0);
  const loc = useLocationStatus();

  useEffect(() => {
    startLocationTracking();
  }, []);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 100);
    return () => clearInterval(t);
  }, [recording]);

  if (!camPerm || !micPerm) return <View style={styles.black} />;

  if (!camPerm.granted || !micPerm.granted) {
    const blocked = (!camPerm.granted && !camPerm.canAskAgain) || (!micPerm.granted && !micPerm.canAskAgain);
    return (
      <View style={[styles.black, styles.center, { paddingHorizontal: 32 }]}>
        <CloseButton top={insets.top} />
        <Text style={styles.permTitle}>Arată-le tuturor vibe-ul</Text>
        <Text style={styles.permText}>
          Ca să filmezi un preview avem nevoie de cameră și microfon.
          {blocked ? ' Le-ai refuzat, deci activează-le din Setări.' : ''}
        </Text>
        {!blocked && (
          <Pressable
            style={styles.primaryBtn}
            onPress={async () => {
              if (!camPerm.granted) await requestCam();
              if (!micPerm.granted) await requestMic();
            }}
          >
            <Text style={styles.primaryBtnText}>Permite accesul</Text>
          </Pressable>
        )}
      </View>
    );
  }

  const start = async () => {
    if (!ready || recording) return;
    setHint(null);
    setElapsed(0);
    startedAt.current = Date.now();
    setRecording(true);
    try {
      const video = await cam.current?.recordAsync({ maxDuration: MAX_PREVIEW_SECONDS });
      const durationS = Math.min((Date.now() - startedAt.current) / 1000, MAX_PREVIEW_SECONDS);
      setRecording(false);
      if (!video?.uri) return;
      if (durationS < MIN_PREVIEW_SECONDS) {
        setHint(`Prea scurt: filmează cel puțin ${MIN_PREVIEW_SECONDS} secunde.`);
        return;
      }
      let thumb = null;
      try {
        thumb = (
          await VideoThumbnails.getThumbnailAsync(video.uri, {
            time: Math.min(1000, durationS * 500),
            quality: 0.6,
          })
        ).uri;
      } catch {}
      onDone({ uri: video.uri, thumb, durationS });
    } catch (e) {
      setRecording(false);
      setHint(`Nu am putut filma: ${e?.message ?? e}`);
    }
  };

  const stop = () => cam.current?.stopRecording();
  const progress = Math.min(elapsed / MAX_PREVIEW_SECONDS, 1);

  return (
    <View style={styles.black}>
      <CameraView
        ref={cam}
        style={StyleSheet.absoluteFill}
        mode="video"
        facing={facing}
        videoQuality="720p"
        onCameraReady={() => setReady(true)}
      />

      {/* Top: close, recording time, area */}
      <LinearGradient colors={['rgba(0,0,0,0.6)', 'transparent']} style={[styles.topFade, { paddingTop: insets.top + space.sm }]}>
        <View style={styles.topRow}>
          <CloseButton inline disabled={recording} />
          {recording ? (
            <View style={styles.recPill}>
              <View style={styles.recDot} />
              <Text style={styles.recText}>
                {fmt(elapsed)} / {fmt(MAX_PREVIEW_SECONDS)}
              </Text>
            </View>
          ) : (
            <AreaPill loc={loc} />
          )}
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
      </LinearGradient>

      {/* Bottom: record button, flip */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.xl }]}>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        {!recording && !hint ? (
          <Text style={styles.hintMuted}>
            Apasă ca să filmezi · max {MAX_PREVIEW_SECONDS}s · expiră în {PREVIEW_TTL_MIN} min
          </Text>
        ) : null}
        <View style={styles.controls}>
          <View style={{ width: 48 }} />
          <Pressable
            onPress={recording ? stop : start}
            disabled={!ready}
            style={[styles.shutterOuter, !ready && { opacity: 0.4 }]}
            accessibilityLabel={recording ? 'Oprește filmarea' : 'Pornește filmarea'}
          >
            <View style={[styles.shutterInner, recording && styles.shutterInnerRec]} />
          </Pressable>
          <Pressable
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
            disabled={recording}
            style={[styles.roundBtn, recording && { opacity: 0.3 }]}
            accessibilityLabel="Schimbă camera"
          >
            <SwitchCamera size={22} color={colors.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function AreaPill({ loc }) {
  let label;
  if (loc.status === 'denied') label = 'Locație refuzată';
  else if (loc.status === 'off') label = 'GPS oprit';
  else if (!loc.coords) label = 'Caut locația…';
  else if (loc.area) label = loc.area.name;
  else label = 'În afara zonelor';
  return (
    <View style={styles.areaPill}>
      {!loc.coords && loc.status === 'tracking' ? (
        <ActivityIndicator size="small" color={colors.pink} />
      ) : (
        <MapPin size={14} color={loc.area ? colors.pink : colors.textMuted} />
      )}
      <Text style={styles.areaPillText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

// ---- 2. Review + upload -------------------------------------------------------
function Review({ clip, onRetake }) {
  const insets = useSafeAreaInsets();
  const loc = useLocationStatus();
  const player = useVideoPlayer(clip.uri, (p) => {
    p.loop = true;
    p.play();
  });

  // GPS picks the area; the user can override it (area_source = 'manual').
  const detected = loc.area?.kind === 'area' ? loc.area.id : null;
  const [manualArea, setManualArea] = useState(null);
  const areaId = manualArea ?? detected;
  const [caption, setCaption] = useState('');
  const [phase, setPhase] = useState('edit'); // edit | uploading | done | error
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [posted, setPosted] = useState(null);

  const submit = async () => {
    if (!areaId || phase === 'uploading') return;
    player.pause();
    setPhase('uploading');
    setProgress(0);
    setError(null);
    try {
      const preview = await uploadPreview({
        videoUri: clip.uri,
        thumbUri: clip.thumb,
        durationS: Math.round(clip.durationS * 10) / 10,
        areaId,
        areaSource: manualArea && manualArea !== detected ? 'manual' : 'gps',
        caption,
        coords: loc.coords,
        onProgress: setProgress,
      });
      // No addPost here: the preview store already has it, and Home reads previews as posts.
      setPosted(preview);
      setPhase('done');
      // The user just showed they care: ask once for background location, which makes the heatmap accurate.
      enableBackgroundTracking();
    } catch (e) {
      setError(e?.message ?? String(e));
      setPhase('error');
      player.play();
    }
  };

  if (phase === 'done') {
    return (
      <View style={[styles.black, styles.center, { paddingHorizontal: 32 }]}>
        <View style={styles.doneIcon}>
          <Check size={34} color={colors.onAccent} strokeWidth={3} />
        </View>
        <Text style={styles.permTitle}>Preview postat!</Text>
        <Text style={styles.permText}>
          Apare la {areaById(areaId)?.name} pentru următoarele {PREVIEW_TTL_MIN} de minute.
          {isSupabaseConfigured ? '' : '\n(Mod demo: Supabase nu e configurat, preview-ul e doar pe telefonul tău.)'}
        </Text>
        <Pressable
          style={styles.primaryBtn}
          onPress={() => router.replace({ pathname: '/previews', params: { start: posted?.id } })}
        >
          <Text style={styles.primaryBtnText}>Vezi preview-urile</Text>
        </Pressable>
        <Pressable style={styles.ghostBtn} onPress={() => router.back()}>
          <Text style={styles.ghostBtnText}>Închide</Text>
        </Pressable>
      </View>
    );
  }

  const uploading = phase === 'uploading';

  return (
    <KeyboardAvoidingView style={styles.black} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />

      <View style={[styles.topRow, { paddingTop: insets.top + space.sm, paddingHorizontal: space.lg }]}>
        <Pressable style={styles.roundBtn} onPress={onRetake} disabled={uploading} accessibilityLabel="Filmează din nou">
          <RotateCcw size={20} color={colors.text} />
        </Pressable>
        <View style={styles.recPill}>
          <Text style={styles.recText}>{fmt(clip.durationS)}</Text>
        </View>
        <CloseButton inline disabled={uploading} />
      </View>

      <View style={{ flex: 1 }} />

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.85)', '#000']}
        style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}
      >
        {/* Area */}
        <View style={styles.areaHeader}>
          <MapPin size={16} color={colors.pink} />
          <Text style={styles.areaHeaderText}>
            {detected
              ? `Detectat automat: ${loc.area.name}`
              : loc.coords
                ? 'Nu ești în nicio zonă cu muzică. Alege tu:'
                : 'Nu avem locația ta. Alege zona:'}
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {AREAS.map((a) => {
            const active = areaId === a.id;
            return (
              <Pressable
                key={a.id}
                disabled={uploading}
                onPress={() => setManualArea(a.id === detected ? null : a.id)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {a.vibeEmoji} {a.name}
                  {a.id === detected ? ' · GPS' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Caption */}
        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="Cum e vibe-ul? (opțional)"
          placeholderTextColor={colors.textFaint}
          maxLength={MAX_CAPTION}
          editable={!uploading}
          style={styles.input}
          returnKeyType="done"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {uploading ? (
          <View style={styles.uploadBox}>
            <View style={styles.uploadTrack}>
              <View style={[styles.uploadFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <Text style={styles.uploadText}>Se încarcă… {Math.round(progress * 100)}%</Text>
          </View>
        ) : (
          <Pressable
            style={[styles.primaryBtn, styles.postBtn, !areaId && { opacity: 0.4 }]}
            onPress={submit}
            disabled={!areaId}
          >
            <Send size={18} color={colors.onAccent} />
            <Text style={styles.primaryBtnText}>{phase === 'error' ? 'Încearcă din nou' : 'Postează preview'}</Text>
          </Pressable>
        )}
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

function CloseButton({ top = 0, inline = false, disabled = false }) {
  return (
    <Pressable
      style={[styles.roundBtn, !inline && { position: 'absolute', top: top + space.sm, right: space.lg }, disabled && { opacity: 0.3 }]}
      onPress={() => router.back()}
      disabled={disabled}
      hitSlop={10}
      accessibilityLabel="Închide"
    >
      <X size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center' },

  permTitle: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.text, textAlign: 'center', letterSpacing: -0.5 },
  permText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: space.md,
  },
  primaryBtn: {
    marginTop: space.xl,
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: 28,
    paddingVertical: 15,
  },
  primaryBtnText: { fontFamily: fonts.bold, fontSize: 16, color: colors.onAccent },
  ghostBtn: { marginTop: space.md, paddingVertical: 12, paddingHorizontal: 20 },
  ghostBtnText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },

  topFade: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.lg, paddingBottom: space.xl },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(17,17,17,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(17,17,17,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF4D6D' },
  recText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  areaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 220,
    backgroundColor: 'rgba(17,17,17,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  areaPillText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, flexShrink: 1 },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginTop: space.md,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.pink },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  hint: { fontFamily: fonts.semibold, fontSize: 13, color: colors.pink, marginBottom: space.lg, textAlign: 'center' },
  hintMuted: { fontFamily: fonts.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.8)', marginBottom: space.lg },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingHorizontal: 40 },
  shutterOuter: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 4,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.pink },
  shutterInnerRec: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#FF4D6D' },

  sheet: { paddingHorizontal: space.lg, paddingTop: 60 },
  areaHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.sm },
  areaHeaderText: { fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text, flex: 1 },
  chips: { gap: space.sm, paddingBottom: space.md },
  chip: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(17,17,17,0.6)',
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  chipTextActive: { color: colors.onAccent },
  input: {
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
    backgroundColor: 'rgba(26,26,26,0.9)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 13,
  },
  error: { fontFamily: fonts.medium, fontSize: 13, color: '#FF7A90', marginTop: space.md },
  postBtn: { marginTop: space.lg },
  uploadBox: { marginTop: space.lg, gap: space.sm },
  uploadTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  uploadFill: { height: '100%', backgroundColor: colors.pink },
  uploadText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  doneIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xl,
  },
});
=======
import Placeholder from '../components/Placeholder';

// Opened by the "+" button as a modal.
export default function PostScreen() {
  return (
    <Placeholder
      modal
      title="Live / Preview"
      owner="neatribuit"
      items={[
        'Filmezi un preview scurt (max 15s) sau pornești un live',
        'Zona se detectează automat din locație',
        'Preview-urile expiră după 30 min, ca feed-ul să arate doar ce e acum',
      ]}
    />
  );
}
>>>>>>> Stashed changes
