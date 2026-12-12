import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { VideoView, useVideoPlayer } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Eye, Footprints, Heart, MessageCircle, X } from 'lucide-react-native';
import { VerifiedName, openComments } from '../../components/PostCard';
import { useStoryPosts } from '../../data/hooks';
import { compact, crowdLabel, crowdNow, placeById, pct } from '../../data/mock';
import { useAppState } from '../../state/AppState';
import { colors, fonts, heatColor, radius, space } from '../../theme';

const DURATION = 5000; // ms per post
const HOLD = 220; // press longer than this pauses instead of skipping
// Video previews (filmed with "+") last as long as the clip.
const durationOf = (post) => (post?.videoUrl && post.durationS ? post.durationS * 1000 : DURATION);

function StoryVideo({ uri, paused }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [paused, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />;
}

// Instagram-style viewer for one story: a venue, or the official Nibiru account.
// Tap right → next, tap left → previous, hold → pause.
export default function StageStories() {
  const { id } = useLocalSearchParams();
  const posts = useStoryPosts(id);
  const { markStageSeen, liked, toggleLike } = useAppState();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);
  const [progress] = useState(() => new Animated.Value(0));
  const pausedAt = useRef(0);
  const pressStart = useRef(0);
  const closing = useRef(false);
  const away = useRef(false); // comments open on top
  const [paused, setPaused] = useState(false); // held down or comments open

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    progress.stopAnimation();
    router.back();
  }, [progress]);

  const next = useCallback(() => {
    if (indexRef.current < posts.length - 1) setIndex((i) => i + 1);
    else close();
  }, [posts.length, close]);

  const play = useCallback(
    (from = 0) => {
      progress.setValue(from);
      Animated.timing(progress, {
        toValue: 1,
        duration: durationOf(posts[indexRef.current]) * (1 - from),
        easing: Easing.linear,
        useNativeDriver: false,
      }).start(({ finished }) => finished && next());
    },
    [progress, next, posts]
  );

  const pause = () =>
    progress.stopAnimation((v) => {
      pausedAt.current = v;
    });

  useEffect(() => {
    if (!posts.length) return undefined;
    play(0);
    return () => progress.stopAnimation();
  }, [index, posts.length, play, progress]);

  // Resume after the comments sheet closes.
  useFocusEffect(
    useCallback(() => {
      if (away.current) {
        away.current = false;
        setPaused(false);
        play(pausedAt.current);
      }
    }, [play])
  );

  useEffect(() => {
    if (posts[0]) markStageSeen(id, posts[0].id);
    Image.prefetch(posts.map((p) => p.media).filter((m) => typeof m === 'string'));
    // Only on open: new posts arriving while watching should ring the bubble again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPressIn = () => {
    pressStart.current = Date.now();
    setPaused(true);
    pause();
  };

  const onPressOut = (e) => {
    setPaused(false);
    if (Date.now() - pressStart.current > HOLD) return play(pausedAt.current);
    if (e.nativeEvent.pageX < width / 3) {
      if (indexRef.current > 0) setIndex((i) => i - 1);
      else play(0);
    } else {
      next();
    }
  };

  const post = posts[index];
  if (!post) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyText}>Nicio postare încă</Text>
        <Pressable onPress={close} style={[styles.close, { top: insets.top + space.sm }]} hitSlop={12}>
          <X size={26} color={colors.text} />
        </Pressable>
      </View>
    );
  }

  const place = placeById(post.areaId);
  const crowd = place?.crowd && crowdNow(place);
  const fill = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const isLiked = !!liked[post.id];

  const onComments = () => {
    pause();
    setPaused(true);
    away.current = true;
    openComments(post.id);
  };

  return (
    <View style={styles.screen}>
      <Pressable style={StyleSheet.absoluteFill} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Image source={post.media} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
        {!!post.videoUrl && <StoryVideo key={post.id} uri={post.videoUrl} paused={paused} />}
      </Pressable>

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.6)', 'transparent']}
        style={[styles.fadeTop, { height: insets.top + 110 }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', 'rgba(0,0,0,0.85)']}
        style={[styles.fadeBottom, { height: insets.bottom + 240 }]}
      />

      {/* Progress + author */}
      <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <View style={styles.bars}>
          {posts.map((p, i) => (
            <View key={p.id} style={styles.bar}>
              <Animated.View style={[styles.barFill, { width: i < index ? '100%' : i === index ? fill : '0%' }]} />
            </View>
          ))}
        </View>
        <View style={styles.author}>
          <Image
            source={post.user.avatar}
            style={[styles.avatar, post.user.official && styles.avatarOfficial]}
            contentFit={post.user.official ? 'contain' : 'cover'}
          />
          <VerifiedName user={post.user} style={styles.authorName} size={13} />
          {post.type === 'live' ? (
            <View style={styles.live}>
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          ) : (
            <Text style={styles.authorTime}>{post.time}</Text>
          )}
          {post.type === 'live' && !!post.viewers && (
            <View style={styles.viewers}>
              <Eye size={13} color={colors.text} />
              <Text style={styles.authorTime}>{compact(post.viewers)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }} />
          <Pressable onPress={close} hitSlop={12} accessibilityLabel="Închide">
            <X size={26} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* Caption + place + actions */}
      <View pointerEvents="box-none" style={[styles.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        {!!post.caption && <Text style={styles.caption}>{post.caption}</Text>}
        <View style={styles.stageRow}>
          {place && (
            <View style={styles.stage}>
              <Text style={styles.stageName}>{place.name}</Text>
              <View style={styles.stageMeta}>
                <View style={[styles.heatDot, { backgroundColor: heatColor(crowd) }]} />
                <Text style={styles.stageMetaText}>
                  {place.wait != null
                    ? `${place.kind} · ${place.wait} min coadă`
                    : `${place.genre} · ${crowdLabel(crowd)} ${pct(crowd)}`}
                </Text>
              </View>
            </View>
          )}
          <Pressable onPress={() => toggleLike(post.id)} hitSlop={10} accessibilityLabel={isLiked ? 'Nu-mi mai place' : 'Îmi place'}>
            <Heart size={26} color={isLiked ? colors.pink : colors.text} fill={isLiked ? colors.pink : 'transparent'} />
          </Pressable>
          <Pressable onPress={onComments} hitSlop={10} accessibilityLabel="Comentarii">
            <MessageCircle size={25} color={colors.text} />
          </Pressable>
          {place && (
            <Pressable
              onPress={() => router.dismissTo({ pathname: '/map', params: { area: place.id, go: '1', at: String(Date.now()) } })}
              style={({ pressed }) => [styles.go, pressed && { opacity: 0.85 }]}
              accessibilityLabel={`Arată ${place.name} pe hartă`}
            >
              <Footprints size={16} color={colors.onAccent} strokeWidth={2.4} />
              <Text style={styles.goText}>{place.walkMin} min</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textMuted },
  close: { position: 'absolute', right: space.lg },

  fadeTop: { position: 'absolute', top: 0, left: 0, right: 0 },
  fadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0 },

  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.md },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.text },
  author: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md, paddingHorizontal: space.xs },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceRaised },
  avatarOfficial: { backgroundColor: colors.bg },
  authorName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  authorTime: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  live: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2 },
  liveText: { fontFamily: fonts.extrabold, fontSize: 10, letterSpacing: 0.5, color: colors.onAccent },
  viewers: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg },
  caption: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.text, marginBottom: space.lg },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  stage: { flex: 1 },
  stageName: { fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: -0.3, color: colors.text },
  stageMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  heatDot: { width: 7, height: 7, borderRadius: 4 },
  stageMetaText: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.75)' },
  go: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: 11,
  },
  goText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onAccent },
});
