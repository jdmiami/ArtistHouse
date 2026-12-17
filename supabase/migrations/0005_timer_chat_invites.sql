-- Round 7: work timer, house chat, QR invites.

-- One running timer per person. Stopping it turns it into a normal work log.
create table if not exists public.work_timers (
  resident_id uuid primary key references public.residents(id) on delete cascade,
  quest_id uuid references public.quests(id) on delete set null,
  note text check (length(note) <= 300),
  started_at timestamptz not null default now()
);

-- House chat (quest_id null) and one thread per quest. Photos are kept like quest photos: small, private to the house.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  quest_id uuid references public.quests(id) on delete cascade,
  author_id uuid references public.residents(id) on delete cascade,
  body text not null default '' check (length(body) <= 2000),
  mentions uuid[] not null default '{}',
  photo_mime text check (photo_mime in ('image/jpeg','image/webp','image/png')),
  photo_data text check (length(photo_data) <= 1500000),
  photo_w int, photo_h int,
  created_at timestamptz not null default now(),
  check (length(body) > 0 or photo_data is not null)
);
create index if not exists chat_house_idx on public.chat_messages(created_at desc) where quest_id is null;
create index if not exists chat_quest_idx on public.chat_messages(quest_id, created_at);

-- Old quest notes become the start of each quest's chat.
insert into public.chat_messages (quest_id, author_id, body, created_at)
select quest_id, author_id, body, created_at from public.quest_comments
where not exists (select 1 from public.chat_messages limit 1);

-- When each person last read the house chat (for the unread dot).
alter table public.residents add column if not exists chat_seen_at timestamptz not null default now();

-- "Someone @mentions me or writes on my quest" becomes a notification choice, on by default.
alter table public.residents drop constraint if exists residents_notify_check;
alter table public.residents alter column notify set default '{assigned,perks,hours,kudos,chat}';
update public.residents set notify = array_append(notify, 'chat') where not ('chat' = any(notify));
alter table public.residents add constraint residents_notify_check check (notify <@ array['assigned','perks','hours','kudos','chat']::text[]);

-- Bumping this cancels every QR / link invite already handed out.
alter table public.house_settings add column if not exists invite_version int not null default 1;

do $$
declare t text;
begin
  foreach t in array array['work_timers','chat_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists app_only on public.%I', t);
    execute format('create policy app_only on public.%I for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()))', t);
  end loop;
end $$;
