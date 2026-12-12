-- Nibiru Heatmap: table privileges for the app (anon / authenticated roles).
-- Newer Supabase projects don't grant these automatically ("permission denied
-- for table ..."). Row Level Security policies (previous migrations) still decide
-- WHICH rows each user can see or change; these grants only open the tables.
-- Run after 20261213000000_core_schema.sql. Safe to re-run.

grant usage on schema public to anon, authenticated;

-- Read: everything public (RLS filters private rows such as notifications, saves).
grant select on all tables in schema public to anon, authenticated;

-- Write: only what the app does, only when signed in.
grant insert, delete         on public.likes          to authenticated;
grant insert, delete         on public.saves          to authenticated;
grant insert, delete         on public.comment_likes  to authenticated;
grant insert, delete         on public.follows        to authenticated;
grant delete                 on public.comments       to authenticated;   -- insert: (post_id, body) granted before
grant delete                 on public.posts          to authenticated;   -- insert / update: columns granted before
grant delete                 on public.notifications  to authenticated;   -- update: (read_at) granted before
grant insert, update, delete on public.push_tokens    to authenticated;
grant insert, update, delete on public.user_settings  to authenticated;
grant insert                 on public.location_pings to authenticated;
grant insert, delete         on public.previews       to authenticated;

-- Re-assert the column-level grants (no-ops if they already exist).
grant insert (venue_id, type, media_bucket, media_path, media_url, video_path, video_url, duration_s, caption, in_feed)
  on public.posts to authenticated;
grant update (caption, venue_id)                             on public.posts         to authenticated;
grant insert (post_id, body)                                 on public.comments      to authenticated;
grant update (read_at)                                       on public.notifications to authenticated;
grant update (handle, name, avatar_url, bio, tastes, updated_at) on public.profiles  to authenticated;

-- Identity columns (location_pings.id, notifications.id) need their sequences.
grant usage, select on all sequences in schema public to authenticated;

-- RPCs the app calls.
grant execute on function public.get_venue_stats(int) to anon, authenticated;
grant execute on function public.heatmap_cells(int, float, int) to anon, authenticated;

-- Tables created later get read access by default (writes stay explicit).
alter default privileges in schema public grant select on tables to anon, authenticated;
