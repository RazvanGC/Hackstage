-- Nibiru Heatmap: core schema. Run AFTER 20261212000000_previews_and_location.sql.
--   venues · profiles · posts · likes · comments · comment_likes · saves · follows
--   notifications (+ push through Expo) · ML outputs · crowd aggregation job
--
-- Supabase dashboard, once:
--   Authentication → Providers → Email: on. For the hackathon, turn OFF "Confirm email"
--   so people can sign in right after registering.
--   Database → Extensions: pg_cron and pg_net are enabled below; if your role can't,
--   enable them there and re-run.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- =============================================================================
-- Settings
-- =============================================================================
create table if not exists public.app_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);
-- app_share: what fraction of the people on site use the app (0–1). Crowd is
-- people_with_app / (capacity × app_share). Start at 1, lower it once you know.
insert into public.app_settings (key, value) values ('app_share', '1.0') on conflict (key) do nothing;

alter table public.app_settings enable row level security;
drop policy if exists "settings readable" on public.app_settings;
create policy "settings readable" on public.app_settings for select to anon, authenticated using (true);

create or replace function public.app_share()
returns double precision language sql stable set search_path = public as $$
  select greatest(0.01, coalesce((select (value #>> '{}')::double precision from public.app_settings where key = 'app_share'), 1.0));
$$;

-- =============================================================================
-- Venues (was public.areas). Stages, food spots and the gate.
-- =============================================================================
do $$ begin
  if to_regclass('public.venues') is null and to_regclass('public.areas') is not null then
    alter table public.areas rename to venues;
  end if;
end $$;

create table if not exists public.venues (
  id        text primary key,
  name      text not null,
  kind      text not null default 'area',
  capacity  int  not null default 500 check (capacity > 0)
);

alter table public.venues drop constraint if exists areas_kind_check;
alter table public.venues drop constraint if exists venues_kind_check;
update public.venues set kind = 'food' where kind = 'zone' and id <> 'gate';
alter table public.venues add constraint venues_kind_check check (kind in ('area', 'food', 'zone'));

alter table public.venues
  add column if not exists genre        text,
  add column if not exists vibe         text,
  add column if not exists now_playing  text,
  add column if not exists walk_min     int,
  add column if not exists map_x        real,          -- venue map viewBox 390 × 540
  add column if not exists map_y        real,
  add column if not exists lat          double precision,
  add column if not exists lng          double precision,
  add column if not exists radius_m     int not null default 40,
  add column if not exists cover_url    text,          -- null = the app uses its bundled photo
  add column if not exists food_kind    text,
  add column if not exists wait_min     int,           -- food: minutes in line
  add column if not exists sort_order   int not null default 0,
  add column if not exists active       boolean not null default true,
  add column if not exists updated_at   timestamptz not null default now();

insert into public.venues (id, name, kind, capacity, genre, vibe, now_playing, walk_min, map_x, map_y, radius_m, food_kind, wait_min, sort_order) values
  ('promenada',     'Promenada Nibiru',     'area',  5000, 'Pop',        'Concert',    'Irina Rimes pe Center Stage', 2, 190, 300, 70, null, null, 1),
  ('beraria',       'Berăria Nibiru',       'area',  1000, 'Petrecere',  'Live',       'Luis Gabriel urcă la 23:30',  3, 280, 220, 45, null, null, 2),
  ('arena',         'Nibiru Arena',         'area', 10000, 'Electronic', 'Club',       'DJ set',                      9, 120, 110, 80, null, null, 3),
  ('parc',          'Parcul de distracții', 'area',  1500, 'Distracții', 'Adrenalină', 'Roata de 40 m',               5, 300, 420, 60, null, null, 4),
  ('planete',       'Muzeul Planetelor',    'area',   600, 'Atracție',   'Chill',      'Planetele sunt iluminate',    6,  90, 440, 45, null, null, 5),
  ('thefool',       'The Fool',             'area',   300, 'Stand-up',   'Comedy',     'Open mic',                    4, 230, 360, 30, null, null, 6),
  ('hype',          'Hype Play',            'area',   400, 'Copii',      'Joacă',      'Loc de joacă de 3500 mp',     7,  60, 300, 40, null, null, 7),
  ('kfc',           'KFC',                  'food',    60, null, null, null, 3, 210, 330, 15, 'Pui',     11, 20),
  ('tacobell',      'Taco Bell',            'food',    60, null, null, null, 3, 220, 345, 15, 'Mexican',  6, 21),
  ('burgerfactory', 'Burger Factory',       'food',    60, null, null, null, 4, 240, 380, 15, 'Burgeri', 14, 22),
  ('trevi',         'Trevi Pizza',          'food',    60, null, null, null, 2, 180, 360, 15, 'Pizza',    5, 23),
  ('baneasa',       'Shaormeria Băneasa',   'food',    60, null, null, null, 2, 170, 330, 15, 'Shaorma',  3, 24),
  ('splendid',      'Splendid Chicken',     'food',    60, null, null, null, 5, 260, 400, 15, 'Pui',      4, 25),
  ('cartofisserie', 'Cartofisserie',        'food',    60, null, null, null, 4, 200, 400, 15, 'Cartofi',  2, 26),
  ('gate',          'Intrare',              'zone',   400, null, null, null, null, 72, 40, 30, null, null, 99)
on conflict (id) do update set
  name = excluded.name, kind = excluded.kind, capacity = excluded.capacity, genre = excluded.genre,
  vibe = excluded.vibe, now_playing = excluded.now_playing, walk_min = excluded.walk_min,
  map_x = excluded.map_x, map_y = excluded.map_y, radius_m = excluded.radius_m,
  food_kind = excluded.food_kind, wait_min = excluded.wait_min, sort_order = excluded.sort_order,
  updated_at = now();

-- GPS from map position (same bounds as src/data/geo.js FESTIVAL_GEO). Only fills
-- empty coordinates, so real ones typed in later are kept.
update public.venues set
  lat = 44.2324 - (map_y / 540.0) * (44.2324 - 44.22754),
  lng = 28.62257 + (map_x / 390.0) * (28.62744 - 28.62257)
where lat is null and map_x is not null;

alter table public.venues enable row level security;
drop policy if exists "areas readable" on public.venues;
drop policy if exists "venues readable" on public.venues;
create policy "venues readable" on public.venues for select to anon, authenticated using (true);

-- =============================================================================
-- Profiles: one per auth user, created by a trigger.
-- =============================================================================
create table if not exists public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  handle           text not null unique check (handle ~ '^[a-z0-9._]{3,30}$'),
  name             text not null default '',
  avatar_url       text,
  bio              text check (char_length(bio) <= 300),
  tastes           text[] not null default '{}',      -- music / activities; input for recommendations
  official         boolean not null default false,    -- Nibiru's own account (badge)
  followers_count  int not null default 0,
  following_count  int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Private per-user data (Account screen: favourites, festivals, saved sets).
create table if not exists public.user_settings (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  account     jsonb not null default '{}',
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Users may edit only these columns (not official / counters).
revoke update on public.profiles from anon, authenticated;
grant update (handle, name, avatar_url, bio, tastes, updated_at) on public.profiles to authenticated;

alter table public.user_settings enable row level security;
drop policy if exists "own settings" on public.user_settings;
create policy "own settings" on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.create_profile_for(uid uuid, email text, meta jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  display text := coalesce(nullif(btrim(meta ->> 'name'), ''), split_part(coalesce(email, ''), '@', 1));
  base    text := lower(regexp_replace(coalesce(nullif(meta ->> 'handle', ''), split_part(coalesce(email, ''), '@', 1)), '[^a-zA-Z0-9._]', '', 'g'));
  h       text;
  i       int := 0;
begin
  if char_length(base) < 3 then base := 'fan' || substr(replace(uid::text, '-', ''), 1, 6); end if;
  base := left(base, 24);
  h := base;
  while exists (select 1 from public.profiles where handle = h) loop
    i := i + 1;
    h := base || i::text;
  end loop;
  insert into public.profiles (id, handle, name) values (uid, h, coalesce(nullif(display, ''), h))
  on conflict (id) do nothing;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.create_profile_for(new.id, new.email, coalesce(new.raw_user_meta_data, '{}'::jsonb));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profiles for users that signed up before this migration.
do $$ declare u record; begin
  for u in select id, email, raw_user_meta_data from auth.users where id not in (select id from public.profiles) loop
    perform public.create_profile_for(u.id, u.email, coalesce(u.raw_user_meta_data, '{}'::jsonb));
  end loop;
end $$;

-- =============================================================================
-- Posts. A preview filmed with "+" automatically becomes a post (same id),
-- so it can be liked / commented and stays in the feed after it expires.
-- =============================================================================
create table if not exists public.posts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid(),
  venue_id        text,
  type            text not null default 'photo' check (type in ('photo', 'video', 'live')),
  media_bucket    text,             -- storage bucket of media_path / video_path
  media_path      text,             -- photo or video thumbnail
  media_url       text,             -- or an external image URL
  video_path      text,
  video_url       text,
  duration_s      real,
  caption         text check (char_length(caption) <= 2200),
  viewers         int,              -- live streams
  in_feed         boolean not null default true,   -- false = only in the venue's story
  preview_id      uuid unique,
  likes_count     int not null default 0,
  comments_count  int not null default 0,
  created_at      timestamptz not null default now(),
  constraint posts_user_id_fkey    foreign key (user_id)    references public.profiles (id) on delete cascade,
  constraint posts_venue_id_fkey   foreign key (venue_id)   references public.venues (id)   on delete set null,
  constraint posts_preview_id_fkey foreign key (preview_id) references public.previews (id) on delete set null
);
create index if not exists posts_recent_idx on public.posts (created_at desc);
create index if not exists posts_venue_idx  on public.posts (venue_id, created_at desc);
create index if not exists posts_user_idx   on public.posts (user_id, created_at desc);

alter table public.posts enable row level security;
drop policy if exists "posts readable" on public.posts;
create policy "posts readable" on public.posts for select to anon, authenticated using (true);
drop policy if exists "insert own posts" on public.posts;
create policy "insert own posts" on public.posts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "update own posts" on public.posts;
create policy "update own posts" on public.posts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "delete own posts" on public.posts;
create policy "delete own posts" on public.posts for delete to authenticated using (user_id = auth.uid());
-- Counters and live viewers are not client-writable.
revoke insert, update on public.posts from anon, authenticated;
grant insert (venue_id, type, media_bucket, media_path, media_url, video_path, video_url, duration_s, caption, in_feed)
  on public.posts to authenticated;
grant update (caption, venue_id) on public.posts to authenticated;

-- Preview author handle comes from the profile, not from the client.
create or replace function public.previews_set_author()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.author_handle := coalesce((select handle from public.profiles where id = new.user_id), new.author_handle);
  return new;
end $$;
drop trigger if exists previews_set_author on public.previews;
create trigger previews_set_author before insert on public.previews
  for each row execute function public.previews_set_author();

create or replace function public.preview_to_post()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.profiles where id = new.user_id) then
    insert into public.posts (id, user_id, venue_id, type, media_bucket, media_path, video_path, duration_s, caption, preview_id, created_at)
    values (new.id, new.user_id, new.area_id, 'video', 'previews', new.thumb_path, new.video_path, new.duration_s, new.caption, new.id, new.created_at)
    on conflict (id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists previews_to_post on public.previews;
create trigger previews_to_post after insert on public.previews
  for each row execute function public.preview_to_post();

-- =============================================================================
-- Likes · comments · comment likes · saves · follows
-- =============================================================================
create table if not exists public.likes (
  post_id     uuid not null,
  user_id     uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id),
  constraint likes_post_id_fkey foreign key (post_id) references public.posts (id) on delete cascade,
  constraint likes_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade
);
create index if not exists likes_user_idx on public.likes (user_id);

create table if not exists public.comments (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null,
  user_id      uuid not null default auth.uid(),
  body         text not null check (char_length(btrim(body)) between 1 and 500),
  likes_count  int not null default 0,
  created_at   timestamptz not null default now(),
  constraint comments_post_id_fkey foreign key (post_id) references public.posts (id) on delete cascade,
  constraint comments_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

create table if not exists public.comment_likes (
  comment_id  uuid not null,
  user_id     uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (comment_id, user_id),
  constraint comment_likes_comment_id_fkey foreign key (comment_id) references public.comments (id) on delete cascade,
  constraint comment_likes_user_id_fkey    foreign key (user_id)    references public.profiles (id) on delete cascade
);
create index if not exists comment_likes_user_idx on public.comment_likes (user_id);

create table if not exists public.saves (
  post_id     uuid not null,
  user_id     uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id),
  constraint saves_post_id_fkey foreign key (post_id) references public.posts (id) on delete cascade,
  constraint saves_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade
);
create index if not exists saves_user_idx on public.saves (user_id, created_at desc);

create table if not exists public.follows (
  follower_id   uuid not null default auth.uid(),
  following_id  uuid not null,
  created_at    timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id),
  constraint follows_follower_id_fkey  foreign key (follower_id)  references public.profiles (id) on delete cascade,
  constraint follows_following_id_fkey foreign key (following_id) references public.profiles (id) on delete cascade
);
create index if not exists follows_following_idx on public.follows (following_id);

alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.comment_likes enable row level security;
alter table public.saves enable row level security;
alter table public.follows enable row level security;

drop policy if exists "likes readable" on public.likes;
create policy "likes readable" on public.likes for select to anon, authenticated using (true);
drop policy if exists "like as self" on public.likes;
create policy "like as self" on public.likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "unlike own" on public.likes;
create policy "unlike own" on public.likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists "comments readable" on public.comments;
create policy "comments readable" on public.comments for select to anon, authenticated using (true);
drop policy if exists "comment as self" on public.comments;
create policy "comment as self" on public.comments for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "delete own comment or on own post" on public.comments;
create policy "delete own comment or on own post" on public.comments for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

drop policy if exists "comment likes readable" on public.comment_likes;
create policy "comment likes readable" on public.comment_likes for select to anon, authenticated using (true);
drop policy if exists "comment like as self" on public.comment_likes;
create policy "comment like as self" on public.comment_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "comment unlike own" on public.comment_likes;
create policy "comment unlike own" on public.comment_likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists "own saves" on public.saves;
create policy "own saves" on public.saves for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "follows readable" on public.follows;
create policy "follows readable" on public.follows for select to anon, authenticated using (true);
drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows for insert to authenticated with check (follower_id = auth.uid());
drop policy if exists "unfollow own" on public.follows;
create policy "unfollow own" on public.follows for delete to authenticated using (follower_id = auth.uid());

-- Clients only send the columns that matter; counters stay server-side.
revoke insert, update on public.comments from anon, authenticated;
grant insert (post_id, body) on public.comments to authenticated;

-- ---- counters ---------------------------------------------------------------
create or replace function public.count_likes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set likes_count = likes_count + 1 where id = new.post_id;
  else
    update public.posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
  end if;
  return null;
end $$;

create or replace function public.count_comments() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set comments_count = comments_count + 1 where id = new.post_id;
  else
    update public.posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
  end if;
  return null;
end $$;

create or replace function public.count_comment_likes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.comments set likes_count = likes_count + 1 where id = new.comment_id;
  else
    update public.comments set likes_count = greatest(0, likes_count - 1) where id = old.comment_id;
  end if;
  return null;
end $$;

create or replace function public.count_follows() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set followers_count = followers_count + 1 where id = new.following_id;
    update public.profiles set following_count = following_count + 1 where id = new.follower_id;
  else
    update public.profiles set followers_count = greatest(0, followers_count - 1) where id = old.following_id;
    update public.profiles set following_count = greatest(0, following_count - 1) where id = old.follower_id;
  end if;
  return null;
end $$;

drop trigger if exists likes_count on public.likes;
create trigger likes_count after insert or delete on public.likes for each row execute function public.count_likes();
drop trigger if exists comments_count on public.comments;
create trigger comments_count after insert or delete on public.comments for each row execute function public.count_comments();
drop trigger if exists comment_likes_count on public.comment_likes;
create trigger comment_likes_count after insert or delete on public.comment_likes for each row execute function public.count_comment_likes();
drop trigger if exists follows_count on public.follows;
create trigger follows_count after insert or delete on public.follows for each row execute function public.count_follows();

-- =============================================================================
-- Notifications (+ Expo push)
-- =============================================================================
create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,   -- recipient
  actor_id    uuid references public.profiles (id) on delete cascade,
  type        text not null check (type in ('like', 'comment', 'comment_like', 'follow', 'crowd', 'system')),
  post_id     uuid references public.posts (id) on delete cascade,
  comment_id  uuid references public.comments (id) on delete cascade,
  venue_id    text references public.venues (id) on delete cascade,
  body        text not null,
  data        jsonb not null default '{}',
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists "mark own read" on public.notifications;
create policy "mark own read" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "delete own notifications" on public.notifications;
create policy "delete own notifications" on public.notifications for delete to authenticated using (user_id = auth.uid());
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

create table if not exists public.push_tokens (
  token       text primary key,                 -- ExponentPushToken[...]
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform    text,
  updated_at  timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
drop policy if exists "own push tokens" on public.push_tokens;
create policy "own push tokens" on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.notify(recipient uuid, actor uuid, kind text, msg text,
  p_post uuid default null, p_comment uuid default null, p_venue text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if recipient is null or recipient = actor then return; end if;
  -- One "like" notification per actor + post per hour (no spam from like/unlike).
  if kind in ('like', 'comment_like') and exists (
    select 1 from public.notifications
    where user_id = recipient and actor_id = actor and type = kind
      and post_id is not distinct from p_post and comment_id is not distinct from p_comment
      and created_at > now() - interval '1 hour'
  ) then return; end if;
  insert into public.notifications (user_id, actor_id, type, body, post_id, comment_id, venue_id)
  values (recipient, actor, kind, msg, p_post, p_comment, p_venue);
end $$;
revoke execute on function public.notify(uuid, uuid, text, text, uuid, uuid, text) from public, anon, authenticated;

create or replace function public.handle_of(uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select '@' || handle from public.profiles where id = uid;
$$;

create or replace function public.on_like_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select user_id from public.posts where id = new.post_id), new.user_id, 'like',
    coalesce(public.handle_of(new.user_id), 'Cineva') || ' a apreciat postarea ta', new.post_id);
  return null;
end $$;

create or replace function public.on_comment_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify((select user_id from public.posts where id = new.post_id), new.user_id, 'comment',
    coalesce(public.handle_of(new.user_id), 'Cineva') || ' a comentat: ' || left(new.body, 80), new.post_id, new.id);
  return null;
end $$;

create or replace function public.on_comment_like_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select user_id, post_id into c from public.comments where id = new.comment_id;
  perform public.notify(c.user_id, new.user_id, 'comment_like',
    coalesce(public.handle_of(new.user_id), 'Cineva') || ' a apreciat comentariul tău', c.post_id, new.comment_id);
  return null;
end $$;

create or replace function public.on_follow_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.following_id, new.follower_id, 'follow',
    coalesce(public.handle_of(new.follower_id), 'Cineva') || ' a început să te urmărească');
  return null;
end $$;

drop trigger if exists likes_notify on public.likes;
create trigger likes_notify after insert on public.likes for each row execute function public.on_like_notify();
drop trigger if exists comments_notify on public.comments;
create trigger comments_notify after insert on public.comments for each row execute function public.on_comment_notify();
drop trigger if exists comment_likes_notify on public.comment_likes;
create trigger comment_likes_notify after insert on public.comment_likes for each row execute function public.on_comment_like_notify();
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows for each row execute function public.on_follow_notify();

-- Every new notification is pushed to the recipient's phones through Expo's push
-- service (pg_net, async). A failure never blocks the like / comment itself.
create or replace function public.send_push() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare msgs jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', t.token, 'title', 'Nibiru Heatmap', 'body', new.body, 'sound', 'default',
           'channelId', 'default',
           'data', jsonb_build_object('notificationId', new.id, 'type', new.type, 'postId', new.post_id, 'venueId', new.venue_id)))
    into msgs
    from public.push_tokens t where t.user_id = new.user_id;
  if msgs is not null then
    perform net.http_post(
      url     := 'https://exp.host/--/api/v2/push/send',
      body    := msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end if;
  return null;
exception when others then
  raise warning 'push failed: %', sqlerrm;
  return null;
end $$;

drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications for each row execute function public.send_push();

-- =============================================================================
-- Crowd: live view, 10-minute snapshots (job), forecast baseline + ML outputs
-- =============================================================================
drop view if exists public.area_crowd_now;

-- A person counts in the venue of their LAST ping from the last 10 minutes.
create or replace view public.venue_crowd_now as
with last_ping as (
  select distinct on (user_id) user_id, area_id
  from public.location_pings
  where recorded_at > now() - interval '10 minutes'
  order by user_id, recorded_at desc
)
select
  v.id                                                                          as venue_id,
  count(lp.user_id)::int                                                        as people,
  least(1.0, count(lp.user_id) / (v.capacity * public.app_share()))::double precision as crowd,
  now()                                                                         as computed_at
from public.venues v
left join last_ping lp on lp.area_id = v.id
group by v.id, v.capacity;

grant select on public.venue_crowd_now to anon, authenticated;

-- Back-compat name used by the first migration / docs.
create or replace view public.area_crowd_now as
  select venue_id as area_id, people, crowd, computed_at from public.venue_crowd_now;
grant select on public.area_crowd_now to anon, authenticated;

-- THE JOB: every 10 minutes, turn the pings into one crowd value per venue.
-- Snapshots are aligned to :00, :10, :20…; re-running in the same slot updates it.
drop function if exists public.take_crowd_snapshot();
create function public.take_crowd_snapshot() returns int
language plpgsql security definer set search_path = public as $$
declare
  slot timestamptz := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
  n int;
begin
  insert into public.crowd_snapshots (area_id, taken_at, people, crowd)
  select venue_id, slot, people, crowd from public.venue_crowd_now
  on conflict (area_id, taken_at) do update set people = excluded.people, crowd = excluded.crowd;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.take_crowd_snapshot() from public, anon, authenticated;

create index if not exists crowd_snapshots_recent_idx on public.crowd_snapshots (taken_at desc);

-- ML team writes these with the service-role key (backend/). The app reads them.
create table if not exists public.crowd_forecasts (
  venue_id     text not null references public.venues (id) on delete cascade,
  horizon_min  int  not null check (horizon_min in (15, 30, 60)),
  crowd        double precision not null check (crowd between 0 and 1),
  people       int,
  model        text,
  computed_at  timestamptz not null default now(),
  primary key (venue_id, horizon_min)
);
alter table public.crowd_forecasts enable row level security;
drop policy if exists "forecasts readable" on public.crowd_forecasts;
create policy "forecasts readable" on public.crowd_forecasts for select to anon, authenticated using (true);

create table if not exists public.recommendations (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  venue_id     text not null references public.venues (id) on delete cascade,
  match        double precision not null check (match between 0 and 1),
  reason       text,
  model        text,
  computed_at  timestamptz not null default now(),
  primary key (user_id, venue_id)
);
alter table public.recommendations enable row level security;
drop policy if exists "own recommendations" on public.recommendations;
create policy "own recommendations" on public.recommendations for select to authenticated using (user_id = auth.uid());

-- Everything the app shows per venue in one call:
--   history: last snapshots + now (oldest → newest), the UI's `crowd` array
--   forecast_30 / forecast_60: ML if fresh (< 30 min), else the recent trend
create or replace function public.get_venue_stats(history_len int default 7)
returns table (
  venue_id         text,
  people           int,
  crowd_now        double precision,
  history          double precision[],
  forecast_30      double precision,
  forecast_60      double precision,
  forecast_source  text
)
language sql stable security definer set search_path = public as $$
  with hist as (
    select s.area_id,
           array_agg(s.crowd order by s.taken_at)                         as h,
           regr_slope(s.crowd, extract(epoch from s.taken_at) / 600.0)    as slope   -- per 10 min
    from (
      select area_id, taken_at, crowd,
             row_number() over (partition by area_id order by taken_at desc) as rn
      from public.crowd_snapshots
      where taken_at > now() - interval '3 hours'
    ) s
    where s.rn < greatest(history_len, 2)
    group by s.area_id
  ),
  ml as (
    select f.venue_id,
           max(f.crowd) filter (where f.horizon_min = 30) as f30,
           max(f.crowd) filter (where f.horizon_min = 60) as f60
    from public.crowd_forecasts f
    where f.computed_at > now() - interval '30 minutes'
    group by f.venue_id
  )
  select
    n.venue_id,
    n.people,
    n.crowd,
    coalesce(h.h, '{}'::double precision[]) || n.crowd,
    coalesce(ml.f30, least(1.0, greatest(0.0, n.crowd + coalesce(h.slope, 0) * 3)))::double precision,
    coalesce(ml.f60, least(1.0, greatest(0.0, n.crowd + coalesce(h.slope, 0) * 6)))::double precision,
    case when ml.f30 is not null then 'ml' when h.slope is not null then 'trend' else 'none' end
  from public.venue_crowd_now n
  left join hist h on h.area_id = n.venue_id
  left join ml on ml.venue_id = n.venue_id;
$$;
grant execute on function public.get_venue_stats(int) to anon, authenticated;

-- Schedule (pg_cron upserts jobs by name, so re-running is safe).
select cron.schedule('crowd-snapshot', '*/10 * * * *', $$select public.take_crowd_snapshot()$$);
select cron.schedule('prune-pings',    '17 * * * *',   $$delete from public.location_pings where recorded_at < now() - interval '2 days'$$);
select cron.schedule('prune-previews', '27 * * * *',   $$delete from public.previews where expires_at < now() - interval '1 day'$$);
select cron.schedule('prune-notifications', '37 3 * * *', $$delete from public.notifications where created_at < now() - interval '30 days'$$);

-- =============================================================================
-- Storage: photos for posts, avatars. Public read, users write only their folder.
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('posts',   'posts',   true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']),
  ('avatars', 'avatars', true,  5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media upload own folder" on storage.objects;
create policy "media upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('posts', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media update own" on storage.objects;
create policy "media update own" on storage.objects for update to authenticated
  using (bucket_id in ('posts', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "media delete own" on storage.objects;
create policy "media delete own" on storage.objects for delete to authenticated
  using (bucket_id in ('posts', 'avatars') and (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================================
-- Realtime: the app refreshes when these change.
-- =============================================================================
do $$
declare t text;
begin
  foreach t in array array['posts', 'comments', 'likes', 'notifications'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Official Nibiru account: register it in the app, then run once
--   update public.profiles set official = true, handle = 'nibiru', name = 'Nibiru' where id = '<its user id>';
