-- Round 9b: the house's spots (beds, land, rooms, apartment) with monthly prices, and who lives where.
-- Applications start closed: first everyone who already lives here sets up, then hosts open applications.

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  kind text not null check (kind in ('top_bunk', 'bottom_bunk', 'land', 'room', 'apartment', 'other')),
  price_month int not null check (price_month between 0 and 100000),
  description text check (length(description) <= 300),
  available_from date, -- a host can mark a taken spot as opening up on a date
  sort int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.residents add column if not exists unit_id uuid references public.units(id) on delete set null;
alter table public.house_settings alter column applications_open set default false;
update public.house_settings set applications_open = false where not exists (select 1 from public.residents where status = 'member' and active and unit_id is not null);

insert into public.units (name, kind, price_month, description, sort)
select * from (values
  ('Hostel top bunk A', 'top_bunk', 500, 'Shared hostel room, top bunk', 10),
  ('Hostel top bunk B', 'top_bunk', 500, 'Shared hostel room, top bunk', 11),
  ('Hostel bottom bunk A', 'bottom_bunk', 700, 'Shared hostel room, bottom bunk', 20),
  ('Hostel bottom bunk B', 'bottom_bunk', 700, 'Shared hostel room, bottom bunk', 21),
  ('Land space', 'land', 500, 'Space on the land for your trailer or tent', 30),
  ('Main room 1', 'room', 1500, 'Private room in the main house', 40),
  ('Main room 2', 'room', 1500, 'Private room in the main house', 41),
  ('Main room 3', 'room', 1500, 'Private room in the main house', 42),
  ('The apartment', 'apartment', 2500, 'Independent: 1 bedroom, living room, kitchen and bathroom', 50)
) as v(name, kind, price_month, description, sort)
where not exists (select 1 from public.units);

alter table public.units enable row level security;
drop policy if exists app_only on public.units;
create policy app_only on public.units for all to anon, authenticated using ((select public.is_app())) with check ((select public.is_app()));
