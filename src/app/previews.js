// Full-screen viewer for the active previews: swipe up/down like stories.
// Params: ?start=<previewId> opens at that preview, ?area=<areaId> shows one area only.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MapPin, Navigation, Video, Volume2, VolumeX, X } from 'lucide-react-native';
import { areaById, crowdLabel, crowdNow, pct } from '../data/mock';
import { timeAgo, usePreviews } from '../services/previews';
import { colors, fonts, heatColor, radius, space } from '../theme';
import { closeScreen } from '../lib/nav';

export default function PreviewsScreen() {
  const { start, area } = useLocalSearchParams();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { items, loading, error } = usePreviews();
  const [muted, setMuted] = useState(false);

  // Freeze the list order while watching so realtime inserts don't shift the page under the user.
  const all = useMemo(() => (area ? items.filter((p) => p.areaId === area) : items), [items, area]);
  // Updated during render when the source changes (React's "adjust state on prop change" pattern).
  const [frozen, setFrozen] = useState({ src: all, list: all });
  if (frozen.src !== all) {
    const prev = frozen.list;
    const kept = prev.filter((p) => all.some((x) => x.id === p.id)); // expired ones drop out
    const added = all.filter((x) => !prev.some((p) => p.id === x.id)); // new ones go to the end
    setFrozen({ src: all, list: prev.length ? [...kept, ...added] : all });
  }
  const list = frozen.list;

  // Until the user scrolls, the active slide is the one we were opened on.
  const [scrolledTo, setActive] = useState(null);
  const active = scrolledTo ?? Math.max(0, list.findIndex((p) => p.id === start));
  const didScroll = useRef(false);
  const listRef = useRef(null);

  useEffect(() => {
    if (didScroll.current || !list.length || !start) return;
    didScroll.current = true;
    const i = list.findIndex((p) => p.id === start);
    if (i > 0) requestAnimationFrame(() => listRef.current?.scrollToIndex({ index: i, animated: false }));
  }, [list, start]);

  const [onViewable] = useState(() => ({ viewableItems }) => {
    const first = viewableItems.find((v) => v.isViewable);
    if (first?.index != null) setActive(first.index);
  });

  const renderItem = useCallback(
    ({ item, index }) => (
      <Slide
        item={item}
        height={height}
        active={index === active}
        near={Math.abs(index - active) <= 1}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        insets={insets}
      />
    ),
    [active, height, muted, insets]
  );

  return (
    <View style={styles.screen}>
      {list.length ? (
        <FlatList
          ref={listRef}
          data={list}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          initialScrollIndex={active > 0 && scrolledTo == null ? active : undefined}
          onScrollToIndexFailed={() => {}}
        />
      ) : (
        <View style={[styles.screen, styles.empty]}>
          {loading ? (
            <ActivityIndicator color={colors.pink} />
          ) : (
            <>
              <Text style={styles.emptyTitle}>
                {area ? `Niciun preview de la ${areaById(area)?.name ?? 'zona asta'}` : 'Niciun preview acum'}
              </Text>
              <Text style={styles.emptyText}>
                {error ? `Eroare: ${error}` : 'Preview-urile dispar după 30 de minute. Fii primul care arată vibe-ul.'}
              </Text>
              <Pressable style={styles.cta} onPress={() => router.replace('/post')}>
                <Video size={18} color={colors.onAccent} />
                <Text style={styles.ctaText}>Filmează un preview</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      <Pressable
        style={[styles.close, { top: insets.top + space.sm }]}
        onPress={() => closeScreen()}
        hitSlop={10}
        accessibilityLabel="Închide"
      >
        <X size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}

function Slide({ item, height, active, near, muted, onToggleMute, insets }) {
  const area = areaById(item.areaId);
  const crowd = area ? crowdNow(area) : null;
  const goThere = () => router.dismissTo({ pathname: '/map', params: { area: item.areaId, go: '1', at: String(Date.now()) } });

  return (
    <View style={{ height, backgroundColor: '#000' }}>
      {item.videoUrl && near ? (
        <PreviewVideo uri={item.videoUrl} active={active} muted={muted} poster={item.thumb ?? area?.cover} />
      ) : (
        <Image source={item.thumb ?? area?.cover} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      )}

      <Pressable style={StyleSheet.absoluteFill} onPress={item.videoUrl ? onToggleMute : undefined} />

      {item.videoUrl ? (
        <View style={[styles.mute, { top: insets.top + space.sm }]} pointerEvents="none">
          {muted ? <VolumeX size={18} color={colors.text} /> : <Volume2 size={18} color={colors.text} />}
        </View>
      ) : null}

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.85)']}
        style={[styles.info, { paddingBottom: insets.bottom + space.xl }]}
        pointerEvents="box-none"
      >
        <View style={styles.areaRow}>
          <View style={styles.areaIcon}>
            <MapPin size={14} color={colors.onAccent} strokeWidth={2.5} />
          </View>
          <Text style={styles.areaName}>{area?.name ?? item.areaId}</Text>
        </View>

        {area ? (
          <View style={styles.tags}>
            <Text style={styles.tag}>🎧 {area.genre}</Text>
            <Text style={styles.tag}>
              {area.vibeEmoji} {area.vibe}
            </Text>
            <View style={styles.tagCrowd}>
              <View style={[styles.dot, { backgroundColor: heatColor(crowd) }]} />
              <Text style={styles.tagText}>
                {crowdLabel(crowd)} · {pct(crowd)}
              </Text>
            </View>
          </View>
        ) : null}

        <Text style={styles.meta}>
          <Text style={styles.handle}>@{item.user}</Text> · {timeAgo(item.createdAt)}
          {item.viewers != null ? ` · ${item.viewers} se uită` : ''}
        </Text>
        {item.caption ? <Text style={styles.caption}>{item.caption}</Text> : null}

        {area ? (
          <Pressable style={styles.cta} onPress={goThere}>
            <Navigation size={18} color={colors.onAccent} />
            <Text style={styles.ctaText}>Du-mă acolo{area.walkMin ? ` · ${area.walkMin} min` : ''}</Text>
          </Pressable>
        ) : null}
      </LinearGradient>
    </View>
  );
}

function PreviewVideo({ uri, active, muted, poster }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sub = player.addListener('statusChange', ({ status }) => setReady(status === 'readyToPlay'));
    return () => sub.remove();
  }, [player]);

  // expo-video's player is controlled through properties, which the compiler rule can't know.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (active) player.play();
    else {
      player.pause();
      // eslint-disable-next-line react-hooks/immutability
      player.currentTime = 0;
    }
  }, [player, active]);

  return (
    <View style={StyleSheet.absoluteFill}>
      {!ready && poster ? <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  close: {
    position: 'absolute',
    right: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(17,17,17,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mute: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(17,17,17,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 80 },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  areaIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaName: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.text, letterSpacing: -0.4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.md },
  tag: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.text,
    backgroundColor: 'rgba(17,17,17,0.6)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  tagCrowd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(17,17,17,0.6)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.textMuted, marginTop: space.md },
  handle: { fontFamily: fonts.bold, color: colors.text },
  caption: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.text, marginTop: 6 },
  cta: {
    marginTop: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  ctaText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onAccent },
  empty: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emptyTitle: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.text, textAlign: 'center' },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    lineHeight: 21,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: space.md,
  },
});
