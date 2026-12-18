-- Round 9: the house commandments, the life tools that come with them, and join-by-application with host approval.

-- ---------- Applications: anyone can ask to move in, a host approves ----------
-- status: member (a resident, active or not), pending (asked to move in), declined (a host said no).
alter table public.residents add column if not exists status text not null default 'member';
alter table public.residents drop constraint if exists residents_status_check;
alter table public.residents add constraint residents_status_check check (status in ('member', 'pending', 'declined'));
alter table public.residents add column if not exists application jsonb;
alter table public.residents add column if not exists applied_at timestamptz;
alter table public.residents add column if not exists decided_by uuid references public.residents(id) on delete set null;
alter table public.residents add column if not exists decided_at timestamptz;
alter table public.residents add column if not exists decline_note text check (length(decline_note) <= 500);
-- Which version of the commandments this person last agreed to (0 = never).
alter table public.residents add column if not exists rules_version int not null default 0;
create index if not exists residents_pending_idx on public.residents(applied_at) where status = 'pending';

-- New notification topics: "join" (hosts: someone asks to move in, someone asks for mediation) and
-- "house" (residency night, someone asks you to move your car).
alter table public.residents drop constraint if exists residents_notify_check;
alter table public.residents alter column notify set default '{assigned,perks,hours,kudos,chat,join,house}';
update public.residents set notify = array_append(notify, 'join') where not ('join' = any(notify));
update public.residents set notify = array_append(notify, 'house') where not ('house' = any(notify));
alter table public.residents add constraint residents_notify_check check (notify <@ array['assigned','perks','hours','kudos','chat','join','house']::text[]);

-- ---------- House settings ----------
alter table public.house_settings add column if not exists commandments text check (length(commandments) <= 8000); -- null = the default six
alter table public.house_settings add column if not exists commandments_version int not null default 1;
alter table public.house_settings add column if not exists applications_open boolean not null default true;
alter table public.house_settings add column if not exists residency_dow int not null default 3 check (residency_dow between 0 and 6); -- 3 = Wednesday
alter table public.house_settings add column if not exists residency_start text not null default '20:00' check (residency_start ~ '^\d{2}:\d{2}$');
alter table public.house_settings add column if not exists residency_end text not null default '24:00' check (residency_end ~ '^\d{2}:\d{2}$');
alter table public.house_settings add column if not exists driveway_spots int not null default 6 check (driveway_spots between 0 and 20);
alter table public.house_settings add column if not exists last_residency_ping date;

-- ---------- 1. Active in your art: weekly goals, show & tell, residency-night check-in ----------
create table if not exists public.art_goals (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  week date not null, -- the residency night the goal was set for
  goal text not null check (length(goal) between 1 and 280),
  outcome text check (outcome in ('done', 'partial', 'missed')),
  result text check (length(result) <= 600), -- show & tell
  link text check (length(link) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (resident_id, week)
);
create table if not exists public.residency_checkins (
  resident_id uuid not null references public.residents(id) on delete cascade,
  week date not null,
  created_at timestamptz not null default now(),
  primary key (resident_id, week)
);

-- ---------- 2. Leave no trace: personal alarms (laundry, oven…) pushed when due ----------
create table if not exists public.alarms (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  label text not null check (length(label) between 1 and 80),
  fire_at timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists alarms_due_idx on public.alarms(fire_at) where sent_at is null;

-- ---------- 4. Conflict resolution: ask for a mediated conversation ----------
create table if not exists public.mediations (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.residents(id) on delete cascade,
  with_id uuid references public.residents(id) on delete set null,
  note text check (length(note) <= 1000),
  status text not null default 'open' check (status in ('open', 'scheduled', 'resolved')),
  scheduled_for timestamptz,
  handled_by uuid references public.residents(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 5. Guests: every guest has a host ----------
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.residents(id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  arrives date not null,
  leaves date not null,
  note text check (length(note) <= 300),
  created_at timestamptz not null default now(),
  check (leaves >= arrives)
);
create index if not exists guests_dates_idx on public.guests(leaves);

-- ---------- 6. Parking: who is where, so nobody gets blocked ----------
create table if not exists public.parking (
  resident_id uuid primary key references public.residents(id) on delete cascade,
  spot text not null check (spot ~ '^(d([1-9]|1[0-9]|20)|grass|street)$'),
  car text check (length(car) <= 60),
  updated_at timestamptz not null default now()
);
create unique index if not exists parking_driveway_unique on public.parking(spot) where spot like 'd%';

do $$
declare t text;
begin
  foreach t in array array['art_goals','residency_checkins','alarms','mediations','guests','parking'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists app_only on public.%I', t);
    execute format('create policy app_only on public.%I for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()))', t);
  end loop;
end $$;
