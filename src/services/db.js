// Supabase data access. Every function returns data in the shapes the screens
// already use (see src/data/mock.js), so swapping mock → Supabase changes no UI.
import { supabase, publicUrl } from '../lib/supabase';
import { mimeFor, uploadFile, userPath } from '../lib/storage';
import { AREAS, FOOD, NIBIRU, placeById } from '../data/mock';
import { timeAgo } from './previews';
import { crowdFromSupabase } from '../ml/supabaseCrowd';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
const ignoreDuplicate = ({ error }) => {
  if (error && error.code !== '23505') throw new Error(error.message);
};

// ---- mapping -----------------------------------------------------------------
const PROFILE_COLS = 'id, handle, name, avatar_url, official';

export const toUser = (p) =>
  p
    ? {
        id: p.id,
        name: p.name || p.handle,
        handle: `@${p.handle}`,
        avatar: p.avatar_url ?? (p.official ? NIBIRU.avatar : null),
        official: !!p.official,
      }
    : { id: 'unknown', name: 'Anonim', handle: '@anonim', avatar: null };

// Same shape as mock ME, plus counters.
export const toMe = (p) => {
  const name = p.name || p.handle;
  return {
    id: p.id,
    name,
    firstName: name.split(/\s+/)[0],
    handle: `@${p.handle}`,
    avatar: p.avatar_url ?? null,
    tastes: p.tastes ?? [],
    official: !!p.official,
    followers: p.followers_count ?? 0,
    following: p.following_count ?? 0,
  };
};

// `likes` / comment `likes` exclude the user's own like: screens add +1 when
// liked[id] is true (same contract as the mock data).
function toPost(row, liked) {
  const bucket = row.media_bucket ?? 'posts';
  return {
    id: row.id,
    user: toUser(row.author),
    areaId: row.venue_id,
    time: timeAgo(row.created_at),
    createdAt: row.created_at,
    type: row.type,
    duration: row.duration_s ? clock(row.duration_s) : undefined,
    durationS: row.duration_s ?? undefined,
    videoUrl: row.video_url ?? publicUrl(bucket, row.video_path) ?? undefined,
    media: row.media_url ?? publicUrl(bucket, row.media_path) ?? placeById(row.venue_id)?.cover,
    caption: row.caption ?? '',
    likes: Math.max(0, (row.likes_count ?? 0) - (liked[row.id] ? 1 : 0)),
    viewers: row.viewers ?? undefined,
    inFeed: row.in_feed,
  };
}

function toComment(c, likedComments) {
  return {
    id: c.id,
    user: toUser(c.author),
    text: c.body,
    time: timeAgo(c.created_at).replace(/^acum /, ''),
    likes: Math.max(0, (c.likes_count ?? 0) - (likedComments[c.id] ? 1 : 0)),
  };
}

// Shape used by src/app/notifications.js: { id, type, title, body, time, read }.
const toNotification = (n) => ({
  id: String(n.id),
  type: n.type,
  title: n.actor?.name || 'Nibiru Heatmap',
  body: n.body,
  text: n.body,
  time: timeAgo(n.created_at),
  createdAt: n.created_at,
  read: !!n.read_at,
  postId: n.post_id,
  commentId: n.comment_id,
  venueId: n.venue_id,
  actor: n.actor ? toUser(n.actor) : null,
});

const asMap = (rows, key) => Object.fromEntries((rows ?? []).map((r) => [r[key], true]));

// ---- feed --------------------------------------------------------------------
const POST_COLS = `id, type, venue_id, media_bucket, media_path, media_url, video_path, video_url, duration_s,
  caption, viewers, in_feed, likes_count, comments_count, created_at,
  author:profiles!posts_user_id_fkey(${PROFILE_COLS}),
  comments(id, body, likes_count, created_at, author:profiles!comments_user_id_fkey(${PROFILE_COLS}))`;

// Newest posts with their comments, plus what this user liked / saved.
export async function fetchFeed(uid, limit = 100) {
  const mine = (table, col) =>
    uid ? supabase.from(table).select(col).eq('user_id', uid) : Promise.resolve({ data: [] });
  const [rows, likes, saves, commentLikes] = await Promise.all([
    supabase
      .from('posts')
      .select(POST_COLS)
      .order('created_at', { ascending: false })
      .order('created_at', { referencedTable: 'comments', ascending: true })
      .limit(limit)
      .then(must),
    mine('likes', 'post_id').then(must),
    mine('saves', 'post_id').then(must),
    mine('comment_likes', 'comment_id').then(must),
  ]);
  const liked = asMap(likes, 'post_id');
  const likedComments = asMap(commentLikes, 'comment_id');
  return {
    posts: rows.map((r) => toPost(r, liked)),
    comments: Object.fromEntries(rows.map((r) => [r.id, (r.comments ?? []).map((c) => toComment(c, likedComments))])),
    liked,
    saved: asMap(saves, 'post_id'),
    likedComments,
  };
}

export async function setLike(postId, on, uid) {
  if (on) ignoreDuplicate(await supabase.from('likes').insert({ post_id: postId }));
  else must(await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', uid));
}

export async function setSave(postId, on, uid) {
  if (on) ignoreDuplicate(await supabase.from('saves').insert({ post_id: postId }));
  else must(await supabase.from('saves').delete().eq('post_id', postId).eq('user_id', uid));
}

export async function setCommentLike(commentId, on, uid) {
  if (on) ignoreDuplicate(await supabase.from('comment_likes').insert({ comment_id: commentId }));
  else must(await supabase.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', uid));
}

export async function insertComment(postId, text) {
  const row = must(
    await supabase
      .from('comments')
      .insert({ post_id: postId, body: text })
      .select(`id, body, likes_count, created_at, author:profiles!comments_user_id_fkey(${PROFILE_COLS})`)
      .single()
  );
  return toComment(row, {});
}

// addPost payload from the screens: { media, type, duration, areaId, caption, videoUrl? }.
// A local file (camera / gallery) is uploaded to the "posts" bucket first.
export async function createPost(uid, { media, type = 'photo', areaId, caption, videoUrl, durationS }) {
  const row = { venue_id: areaId ?? null, type, caption: caption || null, duration_s: durationS ?? null };
  if (typeof media === 'string' && /^https?:\/\//.test(media)) row.media_url = media;
  else if (typeof media === 'string') {
    const ext = mimeFor(media) === 'image/png' ? 'png' : 'jpg';
    row.media_bucket = 'posts';
    row.media_path = await uploadFile('posts', userPath(uid, ext), media);
  }
  if (typeof videoUrl === 'string' && /^https?:\/\//.test(videoUrl)) row.video_url = videoUrl;
  must(await supabase.from('posts').insert(row));
}

// ---- venues + crowd ------------------------------------------------------------
export async function fetchVenues() {
  const [rows, stats] = await Promise.all([
    supabase.from('venues').select('*').eq('active', true).order('sort_order').then(must),
    supabase
      .rpc('get_venue_stats')
      .then(must)
      .catch((e) => {
        console.warn('[db] venue stats unavailable:', e.message);
        return null;
      }),
  ]);
  return { rows, stats };
}

export async function fetchCrowdReadings(now = Date.now()) {
  const [snapshots, forecasts] = await Promise.all([
    supabase.from('crowd_snapshots').select('area_id,taken_at,people,crowd')
      .gte('taken_at', new Date(now - 90 * 60000).toISOString()).lte('taken_at', new Date(now).toISOString()).then(must),
    supabase.from('crowd_forecasts').select('venue_id,horizon_min,crowd,model,computed_at')
      .gte('computed_at', new Date(now - 30 * 60000).toISOString()).then(must)
      .catch((error) => {
        console.warn('[db] forecasts unavailable:', error.message);
        return [];
      }),
  ]);
  return crowdFromSupabase(snapshots, forecasts, now);
}

const padHistory = (h, len = 7) => {
  if (!h?.length) return null;
  const a = h.slice(-len);
  while (a.length < len) a.unshift(a[0]);
  return a;
};

// venues rows + stats → { areas, food } in mock AREAS / FOOD shape. Photos and
// fields missing in the database come from the bundled catalog (mock.js).
export function mergePlaces(rows, stats) {
  const st = Object.fromEntries((stats ?? []).map((s) => [s.venue_id, s]));
  const crowdOf = (id, base) => {
    const s = st[id];
    if (!stats) return { crowd: base?.crowd ?? [0, 0, 0, 0, 0, 0, 0], forecast: base?.forecast ?? { 30: 0, 60: 0 } };
    const crowd = padHistory(s?.history) ?? [0, 0, 0, 0, 0, 0, 0];
    return {
      crowd,
      forecast: { 30: s?.forecast_30 ?? crowd[crowd.length - 1], 60: s?.forecast_60 ?? crowd[crowd.length - 1] },
      people: s?.people ?? 0,
      forecastSource: s?.forecast_source ?? 'none',
    };
  };

  const areas = rows
    .filter((r) => r.kind === 'area')
    .map((r) => {
      const base = AREAS.find((a) => a.id === r.id);
      return {
        ...base,
        id: r.id,
        name: r.name ?? base?.name,
        genre: r.genre ?? base?.genre,
        vibe: r.vibe ?? base?.vibe,
        nowPlaying: r.now_playing ?? base?.nowPlaying,
        walkMin: r.walk_min ?? base?.walkMin,
        x: r.map_x ?? base?.x,
        y: r.map_y ?? base?.y,
        capacity: r.capacity,
        cover: r.cover_url ?? base?.cover,
        ...crowdOf(r.id, base),
      };
    });

  const food = rows
    .filter((r) => r.kind === 'food')
    .map((r) => {
      const base = FOOD.find((f) => f.id === r.id);
      return {
        ...base,
        id: r.id,
        name: r.name ?? base?.name,
        kind: r.food_kind ?? base?.kind,
        wait: r.wait_min ?? base?.wait ?? 0,
        walkMin: r.walk_min ?? base?.walkMin,
        x: r.map_x ?? base?.x,
        y: r.map_y ?? base?.y,
        capacity: r.capacity,
        cover: r.cover_url ?? base?.cover,
        ...crowdOf(r.id, base),
      };
    });

  return { areas, food };
}

// ---- people ------------------------------------------------------------------
export async function fetchMe(uid) {
  const row = must(await supabase.from('profiles').select('*').eq('id', uid).maybeSingle());
  return row ? toMe(row) : null;
}

export async function fetchFollowing(uid) {
  const rows = must(await supabase.from('follows').select('following_id').eq('follower_id', uid));
  return asMap(rows, 'following_id');
}

export async function setFollow(targetId, on, uid) {
  if (on) ignoreDuplicate(await supabase.from('follows').insert({ following_id: targetId }));
  else must(await supabase.from('follows').delete().eq('follower_id', uid).eq('following_id', targetId));
}

export async function updateProfile(uid, patch) {
  const row = {};
  if (patch.name != null) row.name = patch.name;
  if (patch.handle != null) row.handle = patch.handle.replace(/^@/, '').toLowerCase();
  if (patch.avatar !== undefined) row.avatar_url = patch.avatar;
  if (patch.bio !== undefined) row.bio = patch.bio;
  if (patch.tastes) row.tastes = patch.tastes;
  row.updated_at = new Date().toISOString();
  must(await supabase.from('profiles').update(row).eq('id', uid));
}

// Account screen data (AsyncStorage shape { active, demo, newcomer }).
export async function loadAccount() {
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return null;
  const row = must(await supabase.from('user_settings').select('account').eq('user_id', auth.user.id).maybeSingle());
  return row?.account && Object.keys(row.account).length ? row.account : null;
}

export async function saveAccount(account) {
  if (!supabase) return;
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth?.user?.id;
  if (!uid) return;
  const active = account?.[account?.active];
  must(
    await supabase
      .from('user_settings')
      .upsert({ user_id: uid, account, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  );
  if (active) await updateProfile(uid, { name: active.name || undefined, tastes: active.genres ?? [] });
}

// ---- ML outputs ----------------------------------------------------------------
export async function fetchRecommendations(uid) {
  const rows = must(
    await supabase.from('recommendations').select('venue_id, match, reason').eq('user_id', uid).order('match', { ascending: false })
  );
  return rows.map((r) => ({ areaId: r.venue_id, match: r.match, reason: r.reason ?? undefined }));
}

// ---- notifications ---------------------------------------------------------------
export async function fetchNotifications(uid, limit = 50) {
  const rows = must(
    await supabase
      .from('notifications')
      .select(`*, actor:profiles!notifications_actor_id_fkey(${PROFILE_COLS})`)
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(limit)
  );
  return rows.map(toNotification);
}

export async function markNotificationsRead(uid) {
  must(
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).is('read_at', null)
  );
}

export async function savePushToken(token, platform) {
  ignoreDuplicate(
    await supabase
      .from('push_tokens')
      .upsert({ token, platform, updated_at: new Date().toISOString() }, { onConflict: 'token' })
  );
}

// ---- realtime ------------------------------------------------------------------
// onFeed(): posts / comments / likes changed · onNotification(): a new one for me.
export function subscribeChanges(uid, { onFeed, onNotification }) {
  const channel = supabase.channel(`app-${uid ?? 'anon'}`);
  for (const table of ['posts', 'comments', 'likes']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => onFeed?.());
  }
  if (uid) {
    channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` },
      () => onNotification?.()
    );
  }
  channel.subscribe();
  return () => supabase.removeChannel(channel);
}
