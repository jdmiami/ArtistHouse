-- Rent & deposits: one ledger per resident. Charges (rent, fees, deposit due) and money in/out
-- (payments, credits, deposit paid / returned / kept). Amounts are always positive; the kind says which way.

alter table public.units add column if not exists deposit numeric(10,2) check (deposit is null or deposit >= 0); -- null = one month's rent

alter table public.house_settings
  add column if not exists rent_due_day int not null default 1 check (rent_due_day between 1 and 28),
  add column if not exists rent_grace_days int not null default 5 check (rent_grace_days between 0 and 27),
  add column if not exists late_fee numeric(10,2) not null default 0 check (late_fee >= 0),
  add column if not exists rent_auto boolean not null default true,
  add column if not exists rent_instructions text;

alter table public.residents
  add column if not exists rent_override numeric(10,2) check (rent_override is null or rent_override >= 0), -- a custom deal, e.g. part work exchange
  add column if not exists move_in date,
  add column if not exists move_out date;

create table if not exists public.ledger (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  kind text not null check (kind in ('rent','fee','credit','payment','deposit_due','deposit_paid','deposit_refund','deposit_kept')),
  amount numeric(10,2) not null check (amount > 0 and amount <= 100000),
  period date check (period is null or extract(day from period) = 1), -- the month a rent charge or late fee is for
  on_date date not null default current_date,                         -- due date for charges, paid date for money
  method text check (method is null or method in ('cash','zelle','venmo','cashapp','paypal','bank','check','card','other')),
  reference text,
  note text,
  auto text check (auto is null or auto in ('rent','late')),          -- posted by the house automatically
  status text not null default 'ok' check (status in ('ok','pending','void')),
  created_by uuid references public.residents(id) on delete set null,
  confirmed_by uuid references public.residents(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ledger_resident_idx on public.ledger(resident_id, on_date desc);
-- The house never posts the same month's rent (or late fee) twice for someone.
create unique index if not exists ledger_auto_once on public.ledger(resident_id, period, auto) where auto is not null and status <> 'void';

alter table public.ledger enable row level security;
drop policy if exists app_only on public.ledger;
create policy app_only on public.ledger for all using (public.is_app()) with check (public.is_app());

-- New push topic for rent reminders.
alter table public.residents drop constraint if exists residents_notify_check;
alter table public.residents alter column notify set default '{assigned,perks,hours,kudos,chat,join,house,rent}';
update public.residents set notify = array_append(notify, 'rent') where not ('rent' = any(notify));
alter table public.residents add constraint residents_notify_check check (notify <@ array['assigned','perks','hours','kudos','chat','join','house','rent']::text[]);

-- New house role: Rent keeper.
alter table public.residents drop constraint if exists residents_titles_check;
alter table public.residents add constraint residents_titles_check check (titles <@ array['owner','leader','property','exchange','pages','treasurer']::text[]);
