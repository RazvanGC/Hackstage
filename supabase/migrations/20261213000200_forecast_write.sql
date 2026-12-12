-- Service-only, monotonic upsert: an overlapping older run cannot replace a
-- forecast made from a newer snapshot.
create or replace function public.write_crowd_forecasts(forecast_rows jsonb)
returns void
language sql
set search_path = public
as $$
  insert into public.crowd_forecasts (venue_id, horizon_min, crowd, people, model, computed_at)
  select venue_id, horizon_min, crowd, people, model, computed_at
  from jsonb_to_recordset(forecast_rows) as f(
    venue_id text, horizon_min int, crowd double precision, people int, model text, computed_at timestamptz
  )
  on conflict (venue_id, horizon_min) do update
  set crowd = excluded.crowd,
      people = excluded.people,
      model = excluded.model,
      computed_at = excluded.computed_at
  where crowd_forecasts.computed_at <= excluded.computed_at;
$$;
revoke all on function public.write_crowd_forecasts(jsonb) from public, anon, authenticated;
grant select, insert, update on public.crowd_forecasts to service_role;
grant execute on function public.write_crowd_forecasts(jsonb) to service_role;
