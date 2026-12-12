-- Run only after the Edge Function and migration are deployed and the two
-- named secrets exist in Vault. Runs two minutes after each snapshot.
create extension if not exists pg_net with schema extensions;

do $$
begin
  if (select count(*) from vault.decrypted_secrets where name = 'nibiru_forecast_project_url') <> 1
     or (select count(*) from vault.decrypted_secrets where name = 'nibiru_forecast_secret_key') <> 1 then
    raise exception 'Configure both Nibiru forecast secrets in Vault before scheduling';
  end if;
end $$;

select cron.schedule(
  'nibiru-crowd-forecast',
  '2,12,22,32,42,52 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'nibiru_forecast_project_url')
      || '/functions/v1/crowd-forecast',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'nibiru_forecast_secret_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
