-- Hours logged offline carry a client-generated id, so a retried sync can never record them twice.
alter table public.work_logs add column if not exists client_id text;
create unique index if not exists work_logs_client_id_key on public.work_logs (client_id);
