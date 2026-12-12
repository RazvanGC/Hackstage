// Story-ul unui loc (scenă, bar, restaurant) sau al contului oficial Nibiru: o față a cubului.
// Atingere în dreapta → următoarea postare, în stânga → precedenta, ținut apăsat → pauză
// (interfața se ascunde, ca să vezi imaginea). După ultima postare cere story-ul următor
// (onNext), înaintea primei pe cel dinainte (onPrev) — vezi src/app/stage/[id].js.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clock, Eye, Footprints, Heart, MessageCircle, TrendingDown, TrendingUp, X } from 'lucide-react-native';
import { VerifiedName, openComments } from '../PostCard';
import { useComments, useStoryPosts } from '../../data/hooks';
import { compact, crowdLabel, crowdNow, placeById, pct } from '../../data/mock';
import { useAppState } from '../../state/AppState';
import { colors, fonts, heatColor, radius, space } from '../../theme';

const DURATION = 5000; // ms per post
const HOLD = 220; // ținut apăsat mai mult de atât = pauză, nu salt
const MOVED = 10; // px: degetul a glisat (spre alt story), nu a atins
// Clipurile filmate cu „+” durează cât clipul.
const durationOf = (post) => (post?.videoUrl && post.durationS ? post.durationS * 1000 : DURATION);

function StoryVideo({ uri, paused }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}

// „Acum 24% · Liniștit” (+ tendința pe 30 de minute) sau coada, la restaurante.
function CrowdChip({ place }) {
  if (!place) return null;
  if (place.wait != null) {
    return (
      <View style={styles.chip}>
        <Clock size={13} color={colors.blue} strokeWidth={2.4} />
        <Text style={styles.chipText}>Coadă {place.wait} min</Text>
        {!!place.kind && <Text style={styles.chipMuted}>· {place.kind}</Text>}
      </View>
    );
  }
  const now = place.crowd ? crowdNow(place) : null;
  const soon = place.forecast?.[30];
  const delta = Number.isFinite(now) && Number.isFinite(soon) ? soon - now : 0;
  const Trend = delta >= 0.03 ? TrendingUp : delta <= -0.03 ? TrendingDown : null;
  return (
    <View style={styles.chip}>
      <View style={[styles.heatDot, { backgroundColor: heatColor(now) }]} />
      <Text style={styles.chipText}>
        {Number.isFinite(now) ? `Acum ${pct(now)} · ${crowdLabel(now)}` : crowdLabel(now)}
      </Text>
      {Trend && (
        <>
          <Trend size={13} color={colors.textMuted} strokeWidth={2.4} />
          <Text style={styles.chipMuted}>{pct(soon)} în 30 min</Text>
        </>
      )}
    </View>
  );
}

export default function StoryFace({ storyId, story, width, active, paused, onNext, onPrev, onClose }) {
  const posts = useStoryPosts(storyId);
  const { markStageSeen, liked, toggleLike } = useAppState();
  const insets = useSafeAreaInsets();

  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false); // degetul e pe ecran
  const [hidden, setHidden] = useState(false); // ținut apăsat: fără interfață
  const [away, setAway] = useState(false); // comentariile sunt deschise deasupra
  const [restart, setRestart] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  const resume = useRef(0); // fracțiunea la care s-a oprit postarea curentă
  const epoch = useRef(0); // crește la orice „de la zero”: o oprire veche nu mai salvează poziția
  const press = useRef({ x: 0, long: false });

  const post = posts[Math.min(index, Math.max(0, posts.length - 1))];
  const count = posts.length;
  const running = active && !paused && !held && !away && !!post;

  const fromZero = () => {
    epoch.current += 1;
    resume.current = 0;
  };
  const forward = () => {
    fromZero();
    if (index < count - 1) return setIndex(index + 1);
    resume.current = 1; // ultima postare rămâne „plină” cât se întoarce cubul
    onNext();
  };
  const back = () => {
    fromZero();
    if (index > 0) setIndex(index - 1);
    else if (!onPrev()) setRestart((n) => n + 1); // primul story: reia postarea
  };
  // Sfârșitul animației vine mai târziu: are nevoie de `forward` din randarea curentă.
  const forwardRef = useRef(forward);
  useEffect(() => {
    forwardRef.current = forward;
  });

  const postId = post?.id;
  const length = durationOf(post);
  useEffect(() => {
    if (!running) return undefined;
    const mine = epoch.current;
    const from = resume.current >= 1 ? 0 : resume.current; // revenit pe un story terminat: de la capăt
    progress.setValue(from);
    Animated.timing(progress, {
      toValue: 1,
      duration: length * (1 - from),
      easing: Easing.linear,
      useNativeDriver: false,
    }).start(({ finished }) => finished && forwardRef.current());
    return () =>
      progress.stopAnimation((value) => {
        if (mine === epoch.current) resume.current = value;
      });
  }, [running, postId, length, restart, progress]);

  // Bara rămâne unde e (pauză) sau arată starea postării (față inactivă, salt între postări).
  useEffect(() => {
    if (!running) progress.setValue(resume.current);
  }, [running, postId, restart, progress]);

  // Văzut: când story-ul ajunge în față. Postările noi sosite între timp îl marchează din nou ca nevăzut.
  const firstId = posts[0]?.id;
  useEffect(() => {
    if (active && firstId) markStageSeen(storyId, firstId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, storyId]);
  useEffect(() => {
    Image.prefetch(posts.map((p) => p.media).filter((m) => typeof m === 'string'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId]);

  // Reia după ce se închide foaia de comentarii.
  useFocusEffect(
    useCallback(() => {
      setAway(false);
    }, [])
  );

  const onPressIn = (e) => {
    press.current = { x: e.nativeEvent.pageX, long: false };
    setHeld(true);
  };
  const onLongPress = () => {
    press.current.long = true;
    setHidden(true);
  };
  const onPressOut = () => {
    setHeld(false);
    setHidden(false);
  };
  // Doar atingerile adevărate: nu după o apăsare lungă, nu după o glisare spre alt story.
  const onPress = (e) => {
    if (!active || paused || press.current.long) return;
    const x = e.nativeEvent.pageX;
    if (Math.abs(x - press.current.x) > MOVED) return;
    if (x < width / 3) back();
    else forward();
  };

  if (!post) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyText}>Nicio postare încă</Text>
        <Pressable
          onPress={onClose}
          style={[styles.closeAlone, { top: insets.top + space.md }]}
          hitSlop={12}
          accessibilityLabel="Închide"
        >
          <X size={22} color={colors.text} />
        </Pressable>
      </View>
    );
  }

  const place = placeById(post.areaId);
  const live = post.type === 'live';
  const fill = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const isLiked = !!liked[post.id];
  // Story-ul unui loc: titlul e locul, dedesubt cine a postat. Contul oficial: invers.
  const title = story?.name ?? place?.name ?? post.user.name;
  const subtitle = story?.official ? place?.name : post.user.name;
  const thumb = story?.thumb ?? place?.cover ?? post.user.avatar;

  const onComments = () => {
    setAway(true);
    openComments(post.id);
  };
  const goThere = () =>
    router.dismissTo({ pathname: '/map', params: { area: place.id, go: '1', at: String(Date.now()) } });

  return (
    <View style={styles.screen}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onLongPress={onLongPress}
        delayLongPress={HOLD}
        onPress={onPress}
        accessibilityLabel={`Story ${title}. Atinge în dreapta pentru următoarea postare, în stânga pentru cea dinainte.`}
      >
        <Image source={post.media} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} />
        {!!post.videoUrl && <StoryVideo key={post.id} uri={post.videoUrl} paused={!running} />}
      </Pressable>

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.72)', 'rgba(0,0,0,0.28)', 'transparent']}
        locations={[0, 0.55, 1]}
        style={[styles.fadeTop, { height: insets.top + 190 }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.92)']}
        locations={[0, 0.45, 1]}
        style={[styles.fadeBottom, { height: insets.bottom + 330 }]}
      />

      {/* Progres + locul + aglomerația */}
      <View
        pointerEvents={hidden ? 'none' : 'box-none'}
        style={[styles.top, { paddingTop: insets.top + space.sm }, hidden && styles.hidden]}
      >
        <View style={styles.bars}>
          {posts.map((p, i) => (
            <View key={p.id} style={styles.bar}>
              <Animated.View style={[styles.barFill, { width: i < index ? '100%' : i === index ? fill : '0%' }]} />
            </View>
          ))}
        </View>

        <View style={styles.header}>
          <View style={[styles.ring, live && styles.ringLive]}>
            <Image
              source={thumb}
              style={[styles.avatar, story?.official && styles.avatarOfficial]}
              contentFit={story?.official ? 'contain' : 'cover'}
            />
          </View>
          <View style={styles.titles}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {[subtitle, live ? null : post.time].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {live && (
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          )}
          {live && !!post.viewers && (
            <View style={styles.viewers}>
              <Eye size={13} color={colors.text} strokeWidth={2.4} />
              <Text style={styles.viewersText}>{compact(post.viewers)}</Text>
            </View>
          )}
          <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityLabel="Închide">
            <X size={20} color={colors.text} strokeWidth={2.4} />
          </Pressable>
        </View>

        <View pointerEvents="none" style={styles.chips}>
          <CrowdChip place={place} />
        </View>
      </View>

      {/* Cine a postat, ce spune, și drumul până acolo */}
      <View
        pointerEvents={hidden ? 'none' : 'box-none'}
        style={[styles.bottom, { paddingBottom: insets.bottom + space.lg }, hidden && styles.hidden]}
      >
        <View pointerEvents="none" style={styles.author}>
          <Image
            source={post.user.avatar}
            style={[styles.authorAvatar, post.user.official && styles.avatarOfficial]}
            contentFit={post.user.official ? 'contain' : 'cover'}
          />
          <VerifiedName user={post.user} style={styles.authorName} size={13} />
          {!!place && !story?.official && story?.id !== place.id && (
            <Text style={styles.authorMeta} numberOfLines={1}>
              · {place.name}
            </Text>
          )}
        </View>
        {!!post.caption && (
          <View pointerEvents="none">
            <Text style={styles.caption} numberOfLines={4}>
              {post.caption}
            </Text>
          </View>
        )}

        <View style={styles.actions}>
          {place ? (
            <Pressable
              onPress={goThere}
              style={({ pressed }) => [styles.go, pressed && { opacity: 0.85 }]}
              accessibilityLabel={`Du-mă la ${place.name}: traseu pe hartă`}
            >
              <Footprints size={17} color={colors.onAccent} strokeWidth={2.5} />
              <Text style={styles.goText} numberOfLines={1}>
                Du-mă acolo
              </Text>
              {place.walkMin != null && <Text style={styles.goMeta}>{place.walkMin} min</Text>}
            </Pressable>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          <Pressable
            onPress={() => toggleLike(post.id)}
            style={({ pressed }) => [styles.action, pressed && { opacity: 0.8 }]}
            accessibilityLabel={isLiked ? 'Nu-mi mai place' : 'Îmi place'}
          >
            <Heart size={20} color={isLiked ? colors.pink : colors.text} fill={isLiked ? colors.pink : 'transparent'} />
            <Text style={[styles.actionText, isLiked && { color: colors.pink }]}>
              {compact((post.likes ?? 0) + (isLiked ? 1 : 0))}
            </Text>
          </Pressable>
          <CommentsButton postId={post.id} onPress={onComments} />
        </View>
      </View>
    </View>
  );
}

function CommentsButton({ postId, onPress }) {
  const comments = useComments(postId);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && { opacity: 0.8 }]}
      accessibilityLabel="Comentarii"
    >
      <MessageCircle size={20} color={colors.text} />
      <Text style={styles.actionText}>{comments.length}</Text>
    </Pressable>
  );
}

const GLASS = 'rgba(20,20,20,0.55)';
const HAIRLINE = 'rgba(255,255,255,0.16)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textMuted },
  closeAlone: {
    position: 'absolute',
    right: space.lg,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
  },
  hidden: { opacity: 0 },

  fadeTop: { position: 'absolute', top: 0, left: 0, right: 0 },
  fadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0 },

  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.md },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { flex: 1, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 2, backgroundColor: colors.text },

  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  ring: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLive: { borderColor: colors.pink },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceRaised },
  avatarOfficial: { backgroundColor: colors.bg },
  titles: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.extrabold, fontSize: 15.5, letterSpacing: -0.2, color: colors.text },
  subtitle: { fontFamily: fonts.medium, fontSize: 12.5, color: 'rgba(255,255,255,0.78)', marginTop: 1 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.onAccent },
  liveText: { fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: 0.6, color: colors.onAccent },
  viewers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: GLASS,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  viewersText: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
  },

  chips: { flexDirection: 'row', marginTop: space.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  heatDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  chipMuted: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg },
  author: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  authorAvatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceRaised },
  authorName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  authorMeta: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.72)' },
  caption: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.1,
    color: colors.text,
    marginTop: space.sm,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.lg },
  go: {
    flex: 1,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
  },
  goText: { fontFamily: fonts.extrabold, fontSize: 15.5, color: colors.onAccent },
  goMeta: { fontFamily: fonts.bold, fontSize: 13.5, color: 'rgba(26,26,26,0.7)' },
  action: {
    height: 50,
    minWidth: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: GLASS,
    borderWidth: 1,
    borderColor: HAIRLINE,
    borderRadius: radius.pill,
    paddingHorizontal: 13,
  },
  actionText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
});
