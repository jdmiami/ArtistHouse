-- Where the founding host is in the setup walkthrough. null = finished (or a house from before the walkthrough).
alter table public.house_settings
  add column if not exists setup_step text
  check (setup_step is null or setup_step in ('look','rules','spots','rent','quests','open'));
