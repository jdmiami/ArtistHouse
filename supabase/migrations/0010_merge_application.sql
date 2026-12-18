-- Host verdicts merge atomically, so quick clicks on Income / Artistry / Vibe never overwrite each other.
create or replace function public.merge_application(p_id uuid, p_review jsonb, p_top jsonb)
returns jsonb language sql security invoker set search_path = public as $$
  update public.residents
     set application = coalesce(application, '{}'::jsonb) || coalesce(p_top, '{}'::jsonb)
                       || jsonb_build_object('review', coalesce(application->'review', '{}'::jsonb) || coalesce(p_review, '{}'::jsonb))
   where id = p_id and status = 'pending'
  returning application;
$$;
revoke all on function public.merge_application(uuid, jsonb, jsonb) from public;
grant execute on function public.merge_application(uuid, jsonb, jsonb) to anon, authenticated;
