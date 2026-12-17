-- Round 5: push notifications and biometric device keys.

-- What each person wants to hear about. Everything on by default; each is a switch on their profile.
alter table public.residents
  add column if not exists notify text[] not null default '{assigned,perks,hours,kudos}'
  check (notify <@ array['assigned','perks','hours','kudos']::text[]);

-- One row per browser (Web Push) or per installed app (Firebase Cloud Messaging token).
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  kind text not null check (kind in ('web','fcm')),
  endpoint text not null unique check (length(endpoint) <= 2048),
  p256dh text check (length(p256dh) <= 256),
  auth text check (length(auth) <= 256),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subs_resident on public.push_subs(resident_id);

-- A long random key kept in the phone's Keychain/Keystore behind Face ID or a fingerprint.
-- Only its SHA-256 is stored, so a database leak can't be replayed to sign in.
create table if not exists public.device_keys (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  token_hash text not null unique,
  label text not null default 'Phone' check (length(label) <= 60),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists device_keys_resident on public.device_keys(resident_id);

do $$
declare t text;
begin
  foreach t in array array['push_subs','device_keys'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists app_only on public.%I', t);
    execute format('create policy app_only on public.%I for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()))', t);
  end loop;
end $$;

-- iPhone app pushes go straight to Apple (APNs) with the device token the app gets.
alter table public.push_subs drop constraint if exists push_subs_kind_check;
alter table public.push_subs add constraint push_subs_kind_check check (kind in ('web','fcm','apns'));
