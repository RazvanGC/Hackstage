<<<<<<< Updated upstream
import { memo, useRef, useState } from 'react';
import { Alert, Animated, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { BadgeCheck, Bookmark, Ellipsis, Eye, Heart, MapPin, MessageCircle, Play, Send } from 'lucide-react-native';
import { colors, fonts, heatColor, radius, space } from '../theme';
import { compact, crowdLabel, crowdNow, placeById, pct } from '../data/mock';
import { useComments } from '../data/hooks';
import { useAppState } from '../state/AppState';

const DOUBLE_TAP = 280; // ms

export const openComments = (postId) => router.push({ pathname: '/comments/[id]', params: { id: postId } });
export const openPlace = (placeId) => router.push({ pathname: '/map', params: { area: placeId } });

export function sharePost(post, place) {
  Share.share({ message: `${post.caption ? `${post.caption}\n` : ''}${post.user.handle} · ${place?.name ?? 'Nibiru'}` });
}

export function VerifiedName({ user, style, size = 14 }) {
  return (
    <View style={styles.nameRow}>
      <Text style={style} numberOfLines={1}>
        {user.name}
      </Text>
      {user.official && <BadgeCheck size={size + 1} color={colors.bg} fill={colors.pink} strokeWidth={2.2} />}
    </View>
  );
}

function PostCard({ post }) {
  const { liked, like, toggleLike, saved, toggleSave } = useAppState();
  const comments = useComments(post.id);
  const place = placeById(post.areaId);
  const isLiked = !!liked[post.id];
  const isSaved = !!saved[post.id];
  const likes = post.likes + (isLiked ? 1 : 0);

  // Double-tap on the photo → like + heart burst.
  const lastTap = useRef(0);
  const [burst] = useState(() => new Animated.Value(0));
  const onMediaPress = (e) => {
    const now = e.nativeEvent.timestamp;
    if (now - lastTap.current < DOUBLE_TAP) {
      lastTap.current = 0;
      like(post.id);
      burst.setValue(0);
      Animated.sequence([
        Animated.spring(burst, { toValue: 1, useNativeDriver: true, friction: 4, tension: 140 }),
        Animated.timing(burst, { toValue: 0, duration: 220, delay: 350, useNativeDriver: true }),
      ]).start();
    } else {
      lastTap.current = now;
    }
  };

  const onMore = () =>
    Alert.alert(post.user.name, undefined, [
      { text: 'Distribuie', onPress: () => sharePost(post, place) },
      { text: 'Raportează', style: 'destructive' },
      { text: 'Anulează', style: 'cancel' },
    ]);

  const crowd = place?.crowd && crowdNow(place);

  return (
    <View style={styles.card}>
      {/* Author */}
      <View style={styles.header}>
        <Image
          source={post.user.avatar}
          style={[styles.avatar, post.user.official && styles.avatarOfficial]}
          contentFit={post.user.official ? 'contain' : 'cover'}
          transition={200}
        />
        <View style={styles.headerText}>
          <VerifiedName user={post.user} style={styles.name} />
          <Text style={styles.time}>{post.time}</Text>
        </View>
        <Pressable hitSlop={12} onPress={onMore} accessibilityLabel="Mai multe">
          <Ellipsis size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Media with the location tag on top */}
      <Pressable style={styles.mediaWrap} onPress={onMediaPress}>
        <Image source={post.media} style={styles.media} contentFit="cover" transition={250} />

        {post.type === 'live' && (
          <View style={styles.topLeft}>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
            {!!post.viewers && (
              <View style={styles.viewers}>
                <Eye size={12} color={colors.text} />
                <Text style={styles.viewersText}>{compact(post.viewers)}</Text>
              </View>
            )}
          </View>
        )}
        {post.type === 'video' && (
          <View style={[styles.topLeft, styles.videoBadge]}>
            <Play size={12} color={colors.onAccent} fill={colors.onAccent} />
            <Text style={styles.videoBadgeText}>{post.duration ?? 'Video'}</Text>
          </View>
        )}

        <LinearGradient pointerEvents="none" colors={['transparent', 'rgba(0,0,0,0.75)']} style={styles.mediaFade} />

        {place && (
          <Pressable style={styles.location} onPress={() => openPlace(place.id)} hitSlop={6}>
            <View style={styles.locationIcon}>
              <MapPin size={14} color={colors.onAccent} strokeWidth={2.5} />
            </View>
            <View>
              <Text style={styles.locationStage}>{place.name}</Text>
              <View style={styles.locationMeta}>
                <View style={[styles.heatDot, { backgroundColor: heatColor(crowd) }]} />
                <Text style={styles.locationMetaText}>
                  {place.wait != null
                    ? `${place.kind} · ${place.wait} min coadă`
                    : `${place.genre} · ${crowdLabel(crowd)} ${pct(crowd)}`}
                </Text>
              </View>
            </View>
          </Pressable>
        )}

        <Animated.View
          pointerEvents="none"
          style={[styles.burst, { opacity: burst, transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}
        >
          <Heart size={96} color={colors.pink} fill={colors.pink} strokeWidth={1} />
        </Animated.View>
      </Pressable>

      {/* Actions */}
      <View style={styles.actions}>
        <Pressable
          style={styles.action}
          onPress={() => toggleLike(post.id)}
          hitSlop={8}
          accessibilityLabel={isLiked ? 'Nu-mi mai place' : 'Îmi place'}
        >
          <Heart size={23} color={isLiked ? colors.pink : colors.text} fill={isLiked ? colors.pink : 'transparent'} />
          <Text style={styles.actionText}>{compact(likes)}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => openComments(post.id)} hitSlop={8} accessibilityLabel="Comentarii">
          <MessageCircle size={22} color={colors.text} />
          <Text style={styles.actionText}>{comments.length}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => sharePost(post, place)} hitSlop={8} accessibilityLabel="Distribuie">
          <Send size={21} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => toggleSave(post.id)} hitSlop={8} accessibilityLabel={isSaved ? 'Elimină din salvate' : 'Salvează'}>
          <Bookmark size={22} color={isSaved ? colors.pink : colors.text} fill={isSaved ? colors.pink : 'transparent'} />
        </Pressable>
      </View>

      {!!post.caption && (
        <Text style={styles.caption}>
          <Text style={styles.captionHandle}>{post.user.handle} </Text>
          {post.caption}
        </Text>
      )}

      <Pressable onPress={() => openComments(post.id)} hitSlop={4}>
        <Text style={styles.commentsLink}>
          {comments.length === 0
            ? 'Adaugă un comentariu'
            : comments.length === 1
              ? 'Vezi comentariul'
              : `Vezi toate cele ${comments.length} comentarii`}
        </Text>
      </Pressable>
    </View>
  );
}

export default memo(PostCard);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    paddingBottom: space.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xs,
    paddingTop: space.xs,
    paddingBottom: space.md,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceRaised },
  avatarOfficial: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  headerText: { flex: 1, marginLeft: space.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, flexShrink: 1 },
  time: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, marginTop: 1 },

  mediaWrap: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
  media: { width: '100%', aspectRatio: 4 / 5 },
  mediaFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 },
  topLeft: { position: 'absolute', top: space.md, left: space.md, flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pink,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.onAccent },
  liveText: { fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 0.5, color: colors.onAccent },
  viewers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  viewersText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.text },
  videoBadge: {
    gap: 6,
    backgroundColor: colors.blue,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  videoBadgeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onAccent },
  location: {
    position: 'absolute',
    left: space.md,
    bottom: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(17,17,17,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingLeft: 6,
    paddingRight: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  locationIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationStage: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  locationMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  heatDot: { width: 6, height: 6, borderRadius: 3 },
  locationMetaText: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },
  burst: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.xs,
    paddingTop: space.md,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    paddingHorizontal: space.xs,
    paddingTop: space.sm,
  },
  captionHandle: { fontFamily: fonts.bold, color: colors.text },
  commentsLink: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
    color: colors.textFaint,
    paddingHorizontal: space.xs,
    paddingTop: space.sm,
  },
});
=======
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Bookmark, Ellipsis, Heart, MapPin, MessageCircle, Play, Send } from 'lucide-react-native';
import { colors, fonts, heatColor, radius, space } from '../theme';
import { areaById, crowdNow, crowdLabel, pct } from '../data/mock';

export default function PostCard({ post }) {
  const [liked, setLiked] = useState(false);
  const area = areaById(post.areaId);
  const likes = post.likes + (liked ? 1 : 0);

  return (
    <View style={styles.card}>
      {/* Author */}
      <View style={styles.header}>
        <Image source={post.user.avatar} style={styles.avatar} contentFit="cover" transition={200} />
        <View style={styles.headerText}>
          <Text style={styles.name}>{post.user.name}</Text>
          <Text style={styles.time}>{post.time}</Text>
        </View>
        <Pressable hitSlop={12}>
          <Ellipsis size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Media with the location tag on top */}
      <View style={styles.mediaWrap}>
        <Image source={post.media} style={styles.media} contentFit="cover" transition={250} />

        {post.type === 'video' && (
          <View style={styles.videoBadge}>
            <Play size={12} color={colors.onAccent} fill={colors.onAccent} />
            <Text style={styles.videoBadgeText}>{post.duration ?? 'Video'}</Text>
          </View>
        )}

        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={styles.mediaFade} />

        <Pressable
          style={styles.location}
          onPress={() => router.push({ pathname: '/map', params: { area: post.areaId } })}
          hitSlop={6}
        >
          <View style={styles.locationIcon}>
            <MapPin size={14} color={colors.onAccent} strokeWidth={2.5} />
          </View>
          <View>
            <Text style={styles.locationStage}>{area?.name}</Text>
            <Text style={styles.locationFestival}>{post.festival}</Text>
          </View>
        </Pressable>
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <Pressable style={styles.action} onPress={() => setLiked((v) => !v)} hitSlop={8}>
          <Heart
            size={22}
            color={liked ? colors.pink : colors.text}
            fill={liked ? colors.pink : 'transparent'}
          />
          <Text style={styles.actionText}>{likes}</Text>
        </Pressable>
        <Pressable style={styles.action} hitSlop={8}>
          <MessageCircle size={22} color={colors.text} />
          <Text style={styles.actionText}>{post.comments}</Text>
        </Pressable>
        <Pressable style={styles.action} hitSlop={8}>
          <Send size={21} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable hitSlop={8}>
          <Bookmark size={22} color={colors.text} />
        </Pressable>
      </View>

      {area && (
        <View style={styles.tags}>
          <Text style={styles.tag}>🎧 {area.genre}</Text>
          <Text style={styles.tag}>
            {area.vibeEmoji} {area.vibe}
          </Text>
          <View style={styles.tagCrowd}>
            <View style={[styles.tagDot, { backgroundColor: heatColor(crowdNow(area)) }]} />
            <Text style={styles.tagText}>
              {crowdLabel(crowdNow(area))} · {pct(crowdNow(area))}
            </Text>
          </View>
        </View>
      )}

      <Text style={styles.caption}>
        <Text style={styles.captionHandle}>{post.user.handle} </Text>
        {post.caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    paddingBottom: space.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xs,
    paddingTop: space.xs,
    paddingBottom: space.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceRaised,
  },
  headerText: { flex: 1, marginLeft: space.md },
  name: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  time: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, marginTop: 1 },

  mediaWrap: {
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
  },
  media: { width: '100%', aspectRatio: 4 / 5 },
  mediaFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 },
  videoBadge: {
    position: 'absolute',
    top: space.md,
    left: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.blue,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  videoBadgeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onAccent },
  location: {
    position: 'absolute',
    left: space.md,
    bottom: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(17,17,17,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingLeft: 6,
    paddingRight: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  locationIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationStage: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  locationFestival: { fontFamily: fonts.medium, fontSize: 11, color: colors.textMuted },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.xs,
    paddingTop: space.lg,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    paddingHorizontal: space.xs,
    paddingTop: space.md,
  },
  captionHandle: { fontFamily: fonts.bold, color: colors.text },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: space.xs, paddingTop: space.md },
  tag: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.textMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  tagCrowd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagDot: { width: 7, height: 7, borderRadius: 4 },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
});
>>>>>>> Stashed changes
