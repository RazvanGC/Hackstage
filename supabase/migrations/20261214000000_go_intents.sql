-- Nibiru Live Map: intenții „go there” → anticiparea aglomerației.
-- Fiecare apăsare pe „Traseu” / „Pornește navigarea” / butonul de mers din story-uri
-- adaugă un rând. Nimeni nu vede intențiile altcuiva: aplicația citește doar agregatul
-- poi_going_now (persoane DISTINCTE, după ultima lor destinație din ultimele 25 de minute).
-- Client: src/features/map/integration/goingIntents.js. Safe to re-run.

create table if not exists public.go_intents (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  poi_id      text not null check (length(poi_id) between 1 and 80),  -- id-ul locului din hartă
  area_id     text,                                                    -- id-ul din aplicație, dacă există
  eta_min     int check (eta_min between 0 and 180),
  created_at  timestamptz not null default now()
);

create index if not exists go_intents_recent_idx on public.go_intents (created_at desc);
create index if not exists go_intents_user_recent_idx on public.go_intents (user_id, created_at desc);

alter table public.go_intents enable row level security;
drop policy if exists "insert own intents" on public.go_intents;
create policy "insert own intents" on public.go_intents
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "read own intents" on public.go_intents;
create policy "read own intents" on public.go_intents
  for select to authenticated using (user_id = auth.uid());

-- Câte persoane se îndreaptă acum spre fiecare loc (ultima intenție a fiecăruia contează).
-- security_invoker = false (implicit): view-ul agregă peste RLS, dar expune doar numere.
create or replace view public.poi_going_now as
with last_intent as (
  select distinct on (user_id) user_id, poi_id
  from public.go_intents
  where created_at > now() - interval '25 minutes'
  order by user_id, created_at desc
)
select poi_id, count(*)::int as people, now() as computed_at
from last_intent
group by poi_id;

grant select on public.poi_going_now to anon, authenticated;
grant insert (poi_id, area_id, eta_min) on public.go_intents to authenticated;
grant usage, select on all sequences in schema public to authenticated;
