import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  ChevronLeft, ChevronRight, Crown, Eye, Footprints, Heart, Images, MapPin, Navigation, Play, Share2, Sparkles, Users,
} from 'lucide-react-native';
import { compact, crowdLabel, pct } from '../../data/mock';
import { useAppState } from '../../state/AppState';
import { markGoing } from '../../state/goingPosts';
import { colors, fonts, radius, space } from '../../theme';
import { openComments, openPlace, routeToPlace, sharePost } from '../PostCard';

const SLIDE = 232; // lățimea unei poze; următoarea se vede puțin, ca să știi că poți da swipe
const GAP = 10;
const HEIGHT = 292;

// Un loc din feed: albumul cu pozele comunității de acolo. Dai swipe printre poze (cea mai
// bună e prima, cu „Top”), dai like pozei pe care o vezi și pornești spre loc cu „Vreau să merg”.
// group: { placeId, place, posts, likes, going, people } din useFeedGroups (src/data/hooks.js).
export default function PlaceFeedCard({ group, hasStory = false }) {
  const { place, posts, likes, going, people } = group;
  const { liked, toggleLike } = useAppState();
  const [index, setIndex] = useState(0);
  const scroller = useRef(null);
  const current = posts[Math.min(index, posts.length - 1)];
  const isLiked = !!liked[current.id];
  const crowd = place.crowd?.at?.(-1);

  const goTo = (next) => {
    const clamped = Math.max(0, Math.min(posts.length - 1, next));
    scroller.current?.scrollTo({ x: clamped * (SLIDE + GAP), animated: true });
    setIndex(clamped);
  };
  const onScroll = (e) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / (SLIDE + GAP));
    if (next !== index && next >= 0 && next < posts.length) setIndex(next);
  };
  const go = () => {
    markGoing(current.id);
    routeToPlace(place.id);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Sparkles size={22} color={colors.pink} fill={colors.pink} />
        <Text style={styles.name} numberOfLines={1}>
          {place.name}
        </Text>
        <Pressable
          onPress={() => openPlace(place.id)}
          hitSlop={8}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={`${place.name} pe hartă`}
        >
          <MapPin size={18} color={colors.text} />
        </Pressable>
      </View>

      {/* De ce e locul aici în feed: câtă lume e acolo, cât de apreciat e, câți merg */}
      <View style={styles.stats}>
        {Number.isFinite(crowd) && (
          <View style={styles.stat}>
            <Users size={13} color={colors.blue} />
            <Text style={styles.statText}>
              {people ? `${compact(people)} acolo · ` : ''}
              {pct(crowd)} {crowdLabel(crowd).toLowerCase()}
            </Text>
          </View>
        )}
        <View style={styles.stat}>
          <Heart size={13} color={colors.pink} fill={colors.pink} />
          <Text style={styles.statText}>{compact(likes)}</Text>
        </View>
        <View style={styles.stat}>
          <Footprints size={13} color={colors.text} />
          <Text style={styles.statText}>{compact(going)} merg</Text>
        </View>
      </View>

      <Pressable
        onPress={() => (hasStory ? router.push({ pathname: '/stage/[id]', params: { id: place.id } }) : openPlace(place.id))}
        style={({ pressed }) => [styles.overview, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={`Atmosfera acum la ${place.name}: ${posts.length} postări de la comunitate`}
      >
        <View style={styles.overviewIcon}>
          <Images size={20} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.overviewTitle}>Atmosfera acum</Text>
          <Text style={styles.overviewSub} numberOfLines={1}>
            Poze de la comunitate · {posts.length === 1 ? 'o postare' : `${posts.length} postări`}
          </Text>
        </View>
        <ChevronRight size={20} color={colors.pink} />
      </Pressable>

      <View>
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={SLIDE + GAP}
          onScroll={onScroll}
          scrollEventThrottle={32}
          contentContainerStyle={styles.slides}
        >
          {posts.map((post, i) => (
            <Pressable
              key={post.id}
              onPress={() => (i === index ? openComments(post.id) : goTo(i))}
              style={[styles.slide, i === index && styles.slideActive]}
              accessibilityRole="button"
              accessibilityLabel={`${post.user.name}, ${post.time}, ${post.likes} aprecieri${post.caption ? `: ${post.caption}` : ''}`}
            >
              <Image source={post.media} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
              <LinearGradient colors={['rgba(0,0,0,0.45)', 'transparent']} style={styles.scrimTop} />
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={styles.scrimBottom} />

              <View style={styles.badges}>
                {post.top && posts.length > 1 && (
                  <View style={[styles.badge, styles.top]}>
                    <Crown size={12} color={colors.onAccent} fill={colors.onAccent} />
                    <Text style={[styles.badgeText, { color: colors.onAccent }]}>Top</Text>
                  </View>
                )}
                {post.type === 'live' && (
                  <View style={[styles.badge, styles.live]}>
                    <View style={styles.liveDot} />
                    <Text style={[styles.badgeText, { color: colors.onAccent }]}>LIVE</Text>
                  </View>
                )}
                {post.type === 'live' && !!post.viewers && (
                  <View style={styles.badge}>
                    <Eye size={12} color={colors.text} />
                    <Text style={styles.badgeText}>{compact(post.viewers)}</Text>
                  </View>
                )}
                {post.type === 'video' && (
                  <View style={styles.badge}>
                    <Play size={11} color={colors.text} fill={colors.text} />
                    <Text style={styles.badgeText}>{post.duration}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }} />
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{post.time}</Text>
                </View>
              </View>

              <View style={styles.slideFoot}>
                {!!post.caption && (
                  <Text style={styles.caption} numberOfLines={2}>
                    {post.caption}
                  </Text>
                )}
                <View style={styles.slideMeta}>
                  <Image
                    source={post.user.avatar}
                    style={[styles.avatar, post.user.official && { backgroundColor: colors.text }]}
                    contentFit={post.user.official ? 'contain' : 'cover'}
                  />
                  <Text style={styles.handle} numberOfLines={1}>
                    {(post.user.handle || post.user.name).replace(/^@/, '')}
                  </Text>
                  <Footprints size={13} color={colors.text} />
                  <Text style={styles.count}>{compact(post.going ?? 0)}</Text>
                  <Heart size={14} color={colors.pink} fill={colors.pink} />
                  <Text style={styles.count}>{compact(post.likes)}</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {index > 0 && (
          <Pressable onPress={() => goTo(index - 1)} style={[styles.arrow, { left: 6 }]} accessibilityRole="button" accessibilityLabel="Poza anterioară">
            <ChevronLeft size={20} color={colors.text} />
          </Pressable>
        )}
        {index < posts.length - 1 && (
          <Pressable onPress={() => goTo(index + 1)} style={[styles.arrow, { right: 6 }]} accessibilityRole="button" accessibilityLabel="Poza următoare">
            <ChevronRight size={20} color={colors.text} />
          </Pressable>
        )}
      </View>

      {posts.length > 1 && (
        <View style={styles.dots}>
          {posts.map((post, i) => (
            <View key={post.id} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <Pressable
          onPress={() => toggleLike(current.id)}
          style={({ pressed }) => [styles.like, isLiked && styles.likeOn, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityState={{ selected: isLiked }}
          accessibilityLabel={isLiked ? 'Nu îmi mai place poza' : 'Îmi place poza'}
        >
          <Heart size={18} color={isLiked ? colors.pink : colors.text} fill={isLiked ? colors.pink : 'transparent'} />
          <Text style={[styles.likeText, isLiked && { color: colors.pink }]}>{isLiked ? 'Îți place' : 'Îmi place'}</Text>
        </Pressable>
        <Pressable
          onPress={go}
          style={({ pressed }) => [styles.go, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
          accessibilityLabel={`Vreau să merg la ${place.name}: pornește traseul`}
        >
          <Navigation size={16} color={colors.onAccent} strokeWidth={2.5} />
          <Text style={styles.goText} numberOfLines={1}>
            Vreau să merg
          </Text>
        </Pressable>
        <Pressable
          onPress={() => sharePost(current, place)}
          style={({ pressed }) => [styles.iconBtn, styles.share, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel="Distribuie poza"
        >
          <Share2 size={18} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg + 4,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: space.lg,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.lg },
  name: { flex: 1, fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.4, color: colors.text },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },

  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: space.lg, marginTop: space.md },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: colors.surfaceRaised,
  },
  statText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text, fontVariant: ['tabular-nums'] },

  overview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: space.lg,
    marginTop: space.md,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  overviewIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pinkDim,
  },
  overviewTitle: { fontFamily: fonts.bold, fontSize: 15.5, color: colors.text },
  overviewSub: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },

  slides: { paddingHorizontal: space.lg, gap: GAP, marginTop: space.md },
  slide: {
    width: SLIDE,
    height: HEIGHT,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1.5,
    borderColor: colors.border,
    justifyContent: 'space-between',
    opacity: 0.72,
  },
  slideActive: { borderColor: colors.pink, opacity: 1 },
  scrimTop: { position: 'absolute', left: 0, right: 0, top: 0, height: 70 },
  scrimBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  top: { backgroundColor: colors.blue },
  live: { backgroundColor: colors.pink },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.onAccent },
  badgeText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.text },
  slideFoot: { padding: 10, gap: 8 },
  caption: { fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: colors.text },
  slideMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surfaceRaised },
  handle: { flex: 1, fontFamily: fonts.semibold, fontSize: 12.5, color: colors.text, marginLeft: 2 },
  count: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text, marginRight: 4, fontVariant: ['tabular-nums'] },

  arrow: {
    position: 'absolute',
    top: space.md + HEIGHT / 2 - 18,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17,17,17,0.88)',
    borderWidth: 1,
    borderColor: colors.border,
  },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: space.md },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.pink, width: 18 },

  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.lg, marginTop: space.md },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 46,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  likeOn: { borderColor: colors.pink, backgroundColor: colors.pinkDim },
  likeText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  go: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.pink,
  },
  goText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onAccent },
  share: { width: 46, height: 46 },
});
