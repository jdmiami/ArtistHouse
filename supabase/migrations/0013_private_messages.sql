-- Private messages: one person, one manager they picked. Nobody else in the app can read them.
create table if not exists public.private_threads (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.residents(id) on delete cascade,
  manager_id uuid not null references public.residents(id) on delete cascade,
  last_at timestamptz,                                  -- null until something is sent
  last_by uuid references public.residents(id) on delete set null,
  person_seen_at timestamptz,
  manager_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (person_id, manager_id),
  check (person_id <> manager_id)
);
create index if not exists private_threads_manager_idx on public.private_threads(manager_id);

create table if not exists public.private_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.private_threads(id) on delete cascade,
  author_id uuid not null references public.residents(id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists private_messages_thread_idx on public.private_messages(thread_id, created_at desc);
create index if not exists private_messages_author_idx on public.private_messages(author_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['private_threads','private_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists app_only on public.%I', t);
    execute format('create policy app_only on public.%I for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()))', t);
  end loop;
end $$;

-- "A private message" is its own notification choice, on by default.
alter table public.residents drop constraint if exists residents_notify_check;
alter table public.residents alter column notify set default '{assigned,perks,hours,kudos,chat,private,join,house,rent}';
update public.residents set notify = array_append(notify, 'private') where not ('private' = any(notify));
alter table public.residents add constraint residents_notify_check check (notify <@ array['assigned','perks','hours','kudos','chat','private','join','house','rent']::text[]);

-- Income answers are only for deciding: they go once someone is in. (The app does this on approval from now on.)
update public.residents
   set application = (application - 'income') #- '{review,income}'
 where status = 'member' and application is not null and (application ? 'income' or application #> '{review,income}' is not null);

-- Declined applications are deleted after 30 days (see /api/cron).
create index if not exists residents_declined_idx on public.residents(decided_at) where status = 'declined';
