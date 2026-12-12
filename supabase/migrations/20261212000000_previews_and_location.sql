-- Nibiru Heatmap: previews (short videos) + location pings + crowd heatmap.
-- Run in Supabase: SQL Editor → paste → Run (or `supabase db push`).
-- Also enable: Authentication → Providers → Anonymous sign-ins (until real login exists).

-- ---------------------------------------------------------------------------
-- Areas: mirrors src/data/mock.js + src/data/geo.js (id, capacity, geofence).
-- ---------------------------------------------------------------------------
create table if not exists public.areas (
  id        text primary key,
  name      text not null,
  kind      text not null default 'area' check (kind in ('area', 'zone')), -- zone = no music (food, gate)
  capacity  int  not null check (capacity > 0)
);

insert into public.areas (id, name, kind, capacity) values
  ('promenada',     'Promenada Nibiru',     'area',  5000),
  ('beraria',       'Berăria Nibiru',       'area',  1000),
  ('arena',         'Nibiru Arena',         'area', 10000),
  ('parc',          'Parcul de distracții', 'area',  1500),
  ('planete',       'Muzeul Planetelor',    'area',   600),
  ('thefool',       'The Fool',             'area',   300),
  ('hype',          'Hype Play',            'area',   400),
  ('kfc',           'KFC',                  'zone',    60),
  ('tacobell',      'Taco Bell',            'zone',    60),
  ('burgerfactory', 'Burger Factory',       'zone',    60),
  ('trevi',         'Trevi Pizza',          'zone',    60),
  ('baneasa',       'Shaormeria Băneasa',   'zone',    60),
  ('splendid',      'Splendid Chicken',     'zone',    60),
  ('cartofisserie', 'Cartofisserie',        'zone',    60),
  ('gate',          'Intrare',              'zone',   400)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, capacity = excluded.capacity;

alter table public.areas enable row level security;
drop policy if exists "areas readable" on public.areas;
create policy "areas readable" on public.areas for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Location pings: sent by the app about every minute (src/services/location.js).
-- Raw pings are private: users can only insert / read their own. Everyone else
-- only sees aggregates through the views / functions below.
-- ---------------------------------------------------------------------------
create table if not exists public.location_pings (
  id           bigint generated always as identity primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  accuracy_m   int,
  area_id      text references public.areas (id),          -- null = on the venue but in no area
  source       text not null default 'foreground' check (source in ('foreground', 'background', 'heartbeat')),
  recorded_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index if not exists location_pings_recent_idx on public.location_pings (recorded_at desc);
create index if not exists location_pings_user_recent_idx on public.location_pings (user_id, recorded_at desc);

alter table public.location_pings enable row level security;
drop policy if exists "insert own pings" on public.location_pings;
create policy "insert own pings" on public.location_pings
  for insert to authenticated
  with check (user_id = auth.uid() and recorded_at > now() - interval '1 day' and recorded_at < now() + interval '5 minutes');
drop policy if exists "read own pings" on public.location_pings;
create policy "read own pings" on public.location_pings
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Crowd right now, per area. A person counts in the area of their LAST ping
-- from the last 10 minutes (so nobody is counted twice).
-- crowd = people / capacity, capped at 1: same 0–1 scale the UI uses.
-- ---------------------------------------------------------------------------
create or replace view public.area_crowd_now as
with last_ping as (
  select distinct on (user_id) user_id, area_id
  from public.location_pings
  where recorded_at > now() - interval '10 minutes'
  order by user_id, recorded_at desc
)
select
  a.id                                                    as area_id,
  count(lp.user_id)::int                                  as people,
  least(1.0, count(lp.user_id)::float / a.capacity)       as crowd,
  now()                                                   as computed_at
from public.areas a
left join last_ping lp on lp.area_id = a.id
group by a.id, a.capacity;

grant select on public.area_crowd_now to anon, authenticated;

-- Heat cells for drawing a real heatmap on the map: pings of the last N minutes
-- snapped to a grid (~11 m with cell_deg = 0.0001). Only cells with at least
-- min_people distinct people are returned, so no single person is exposed.
-- Map team: convert lat/lng to map x/y with toMapXY() in src/data/geo.js.
create or replace function public.heatmap_cells(minutes int default 10, cell_deg float default 0.0001, min_people int default 3)
returns table (lat double precision, lng double precision, people int)
language sql stable security definer set search_path = public as $$
  with last_ping as (
    select distinct on (user_id) user_id, lat, lng
    from public.location_pings
    where recorded_at > now() - make_interval(mins => least(greatest(minutes, 1), 60))
    order by user_id, recorded_at desc
  )
  select
    (round(lat / cell_deg) * cell_deg)::double precision,
    (round(lng / cell_deg) * cell_deg)::double precision,
    count(*)::int
  from last_ping
  group by 1, 2
  having count(*) >= greatest(min_people, 2);
$$;

grant execute on function public.heatmap_cells(int, float, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Crowd history for the ML forecast: one snapshot per area every 10 minutes.
-- (Also gives the UI its `crowd` array: last 7 snapshots.)
-- ---------------------------------------------------------------------------
create table if not exists public.crowd_snapshots (
  area_id   text not null references public.areas (id),
  taken_at  timestamptz not null default date_trunc('minute', now()),
  people    int not null,
  crowd     double precision not null,
  primary key (area_id, taken_at)
);

alter table public.crowd_snapshots enable row level security;
drop policy if exists "snapshots readable" on public.crowd_snapshots;
create policy "snapshots readable" on public.crowd_snapshots for select to anon, authenticated using (true);

create or replace function public.take_crowd_snapshot()
returns void language sql security definer set search_path = public as $$
  insert into public.crowd_snapshots (area_id, people, crowd)
  select area_id, people, crowd from public.area_crowd_now
  on conflict do nothing;
$$;

-- Schedule it (Database → Extensions → enable pg_cron first), then run once:
--   select cron.schedule('crowd-snapshot', '*/10 * * * *', 'select public.take_crowd_snapshot()');
-- Keep the pings table small (raw pings older than 2 days aren't needed):
--   select cron.schedule('prune-pings', '0 * * * *', $$delete from public.location_pings where recorded_at < now() - interval '2 days'$$);

-- ---------------------------------------------------------------------------
-- Previews: short videos (≤ 15 s) that expire after 30 minutes.
-- ---------------------------------------------------------------------------
create table if not exists public.previews (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id        text not null references public.areas (id),
  area_source    text not null default 'gps' check (area_source in ('gps', 'manual')),
  video_path     text not null,
  thumb_path     text,
  caption        text check (char_length(caption) <= 150),
  duration_s     real check (duration_s > 0 and duration_s <= 16),
  lat            double precision,
  lng            double precision,
  author_handle  text,                               -- until a profiles table exists
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '30 minutes'
);

create index if not exists previews_active_idx on public.previews (expires_at desc, created_at desc);
create index if not exists previews_area_idx on public.previews (area_id, created_at desc);

alter table public.previews enable row level security;
drop policy if exists "active previews readable" on public.previews;
create policy "active previews readable" on public.previews
  for select to anon, authenticated using (expires_at > now() or user_id = auth.uid());
drop policy if exists "insert own previews" on public.previews;
create policy "insert own previews" on public.previews
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and expires_at <= now() + interval '31 minutes'
    and video_path like auth.uid()::text || '/%'
  );
drop policy if exists "delete own previews" on public.previews;
create policy "delete own previews" on public.previews
  for delete to authenticated using (user_id = auth.uid());

-- New previews show up live in the app (Supabase Realtime).
do $$ begin
  alter publication supabase_realtime add table public.previews;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Storage bucket: public read, each user uploads only into their own folder.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('previews', 'previews', true, 52428800, array['video/mp4', 'video/quicktime', 'image/jpeg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "previews upload own folder" on storage.objects;
create policy "previews upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'previews' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "previews delete own" on storage.objects;
create policy "previews delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'previews' and (storage.foldername(name))[1] = auth.uid()::text);

-- Expired clips: delete rows older than a day (files can be removed with a
-- small Edge Function or by hand; they're no longer listed anywhere):
--   select cron.schedule('prune-previews', '15 * * * *', $$delete from public.previews where expires_at < now() - interval '1 day'$$);
