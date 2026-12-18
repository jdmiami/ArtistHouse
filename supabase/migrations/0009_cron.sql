-- Small private key/value store for the app (server only, like every table here).
create table if not exists public.app_kv (key text primary key, value text not null);
alter table public.app_kv enable row level security;
drop policy if exists app_only on public.app_kv;
create policy app_only on public.app_kv for all using (public.is_app()) with check (public.is_app());

-- A random token the database and the app share; generated here, never typed anywhere.
insert into public.app_kv (key, value) values ('cron_token', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Every minute: due alarms and the residency-night reminder.
select cron.unschedule('artist-house-tick') where exists (select 1 from cron.job where jobname = 'artist-house-tick');
select cron.schedule(
  'artist-house-tick',
  '* * * * *',
  $$ select net.http_post(
       url := 'https://artist-house-work-exchange.vercel.app/api/cron',
       headers := jsonb_build_object('authorization', 'Bearer ' || (select value from public.app_kv where key = 'cron_token'), 'content-type', 'application/json'),
       body := '{}'::jsonb,
       timeout_milliseconds := 10000
     ) $$
);
