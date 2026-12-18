-- House clock: 'today', 'late' and week boundaries follow the house's time zone, not UTC.
alter table public.house_settings add column if not exists timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64);
