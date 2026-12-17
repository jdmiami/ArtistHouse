-- House roles, project roles + sub-projects, perks with votes, free work exchange, quest photos, house page.

-- House roles a person can hold (several at once). Capabilities are in src/lib/roles.ts.
alter table public.residents
  add column if not exists titles text[] not null default '{}'
  check (titles <@ array['owner','leader','property','exchange','pages']::text[]);

-- House page, edited by the page manager.
alter table public.house_settings
  add column if not exists welcome text,
  add column if not exists rules text;

-- Sub-projects and upgrade projects.
alter table public.projects
  add column if not exists parent_id uuid references public.projects(id) on delete set null,
  add column if not exists kind text not null default 'project' check (kind in ('project','upgrade'));
create index if not exists projects_parent_idx on public.projects(parent_id);

-- Who does what on a project. The lead stays in projects.lead_id.
create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  resident_id uuid not null references public.residents(id) on delete cascade,
  role text not null default 'crew' check (role in ('maintainer','crew')),
  created_at timestamptz not null default now(),
  primary key (project_id, resident_id)
);

-- Free work: hours given for house upgrades, tracked apart from credited work-exchange hours.
alter table public.work_logs
  add column if not exists kind text not null default 'exchange' check (kind in ('exchange','free'));

-- Perks / amenities the owner offers and the house votes on.
create table if not exists public.perks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  emoji text not null default '✨',
  est_cost numeric check (est_cost is null or est_cost >= 0),
  status text not null default 'voting' check (status in ('voting','bought','installed','declined')),
  free_hours_each numeric not null default 0 check (free_hours_each >= 0 and free_hours_each <= 100),
  project_id uuid references public.projects(id) on delete set null,
  created_by uuid references public.residents(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists public.perk_votes (
  perk_id uuid not null references public.perks(id) on delete cascade,
  resident_id uuid not null references public.residents(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (perk_id, resident_id)
);

-- Photo proof on quests (compressed JPEG/WebP, base64; small houses → a few MB total).
create table if not exists public.quest_photos (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid not null references public.quests(id) on delete cascade,
  author_id uuid references public.residents(id) on delete cascade,
  kind text not null default 'after' check (kind in ('before','after')),
  mime text not null check (mime in ('image/jpeg','image/webp','image/png')),
  data text not null check (length(data) <= 1500000),
  width int, height int,
  created_at timestamptz not null default now()
);
create index if not exists quest_photos_quest_idx on public.quest_photos(quest_id);

do $$
declare t text;
begin
  foreach t in array array['project_members','perks','perk_votes','quest_photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists app_only on public.%I', t);
    execute format('create policy app_only on public.%I for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()))', t);
  end loop;
end $$;
