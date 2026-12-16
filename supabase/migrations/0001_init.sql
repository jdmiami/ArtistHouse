-- Schema for Make Artist House Great Again. Run once on a fresh Supabase project.
-- Afterwards: select secret from private.app_secret;  → put it in APP_DB_SECRET.
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.app_secret (id int primary key default 1 check (id = 1), secret text not null);
insert into private.app_secret (secret) values (encode(gen_random_bytes(32), 'hex'));

create or replace function public.is_app() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (current_setting('request.headers', true)::json ->> 'x-app-secret')
      = (select s.secret from private.app_secret s where s.id = 1),
    false)
$$;
revoke all on function public.is_app() from public;
grant execute on function public.is_app() to anon, authenticated;

create table public.house_settings (
  id int primary key default 1 check (id = 1),
  house_name text not null default 'Artist House',
  invite_code text not null,
  week_start int not null default 1,
  created_at timestamptz not null default now()
);

create table public.residents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  handle text not null unique,
  pin_hash text not null,
  role text not null default 'resident' check (role in ('admin','steward','resident')),
  avatar_style text not null default 'adventurer',
  avatar_seed text not null default gen_random_uuid()::text,
  avatar_bg text not null default 'c6ff3d',
  bio text, practice text, room text,
  weekly_commitment_hours numeric not null default 8,
  active boolean not null default true,
  failed_pins int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  emoji text not null default '🛠️', color text not null default '#3df2ff',
  status text not null default 'active' check (status in ('idea','active','paused','done')),
  lead_id uuid references public.residents(id) on delete set null,
  due_date date,
  created_by uuid references public.residents(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.quests (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text,
  zone text not null default 'common',
  category text not null default 'maintenance' check (category in ('maintenance','repair','cleaning','garden','project','errand','admin')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'todo' check (status in ('todo','doing','review','done')),
  points int not null default 10 check (points between 0 and 500),
  est_minutes int not null default 30,
  assignee_id uuid references public.residents(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  due_date date,
  recurrence text not null default 'none' check (recurrence in ('none','daily','weekly','biweekly','monthly')),
  created_by uuid references public.residents(id) on delete set null,
  created_at timestamptz not null default now(),
  started_at timestamptz, completed_at timestamptz,
  completed_by uuid references public.residents(id) on delete set null,
  verified_by uuid references public.residents(id) on delete set null
);
create index quests_status_idx on public.quests(status);
create index quests_assignee_idx on public.quests(assignee_id);
create index quests_project_idx on public.quests(project_id);

create table public.quest_comments (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests(id) on delete cascade,
  author_id uuid references public.residents(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);
create index quest_comments_quest_idx on public.quest_comments(quest_id);

create table public.work_logs (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  quest_id uuid references public.quests(id) on delete set null,
  minutes int not null check (minutes > 0 and minutes <= 24*60),
  note text,
  work_date date not null default current_date,
  verified_by uuid references public.residents(id) on delete set null,
  created_at timestamptz not null default now()
);
create index work_logs_resident_idx on public.work_logs(resident_id, work_date);

create table public.kudos (
  id uuid primary key default gen_random_uuid(),
  from_id uuid references public.residents(id) on delete set null,
  to_id uuid not null references public.residents(id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

create table public.activity (
  id bigint generated always as identity primary key,
  actor_id uuid references public.residents(id) on delete set null,
  verb text not null, summary text not null, link text,
  created_at timestamptz not null default now()
);
create index activity_created_idx on public.activity(created_at desc);

do $$
declare t text;
begin
  foreach t in array array['house_settings','residents','projects','quests','quest_comments','work_logs','kudos','activity'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy app_only on public.%I for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()))', t);
  end loop;
end $$;
