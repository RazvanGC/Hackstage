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
