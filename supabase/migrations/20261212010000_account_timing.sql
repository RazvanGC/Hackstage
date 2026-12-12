-- Requires the areas / crowd_snapshots migration and Supabase Auth.
create table public.festival_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 128),
  genres text[] not null default '{}',
  interests text[] not null default '{}',
  favorites text[] not null default '{}',
  saved_ids text[] not null default '{}',
  seen_ids text[] not null default '{}',
  attended text[] not null default '{}',
  visited text[] not null default '{}',
  ready boolean not null default false,
  revision integer not null default 1 check (revision > 0)
);

alter table public.festival_profiles enable row level security;
revoke all on public.festival_profiles from public, anon, authenticated;
grant select, insert, update on public.festival_profiles to authenticated;
create policy own_profile on public.festival_profiles
  for all to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
  with check (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

-- Exact time windows for the shared concert catalog. Only organizers write.
create table public.festival_set_times (
  set_id text primary key,
  area_id text not null references public.areas(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at)
);
alter table public.festival_set_times enable row level security;
revoke all on public.festival_set_times from public, anon, authenticated;
grant select on public.festival_set_times to anon, authenticated;
create policy schedule_read on public.festival_set_times for select to anon, authenticated using (true);
grant select on public.crowd_snapshots to anon, authenticated;
create index if not exists snapshots_latest on public.crowd_snapshots(taken_at desc);
