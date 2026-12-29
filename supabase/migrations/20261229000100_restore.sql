-- Merge only the signed-in owner's missing rows. Existing balances and preferences win.
create function public.restore_records(archive jsonb, preview boolean default true)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  owner_id uuid := auth.uid();
  relation text;
  batch jsonb;
  present integer;
  counts jsonb := '{}';
begin
  if owner_id is null or archive->>'version' is distinct from '1' then
    raise exception 'Invalid backup version or account';
  end if;
  foreach relation in array array['categories','accounts','recurring_transactions','transactions',
       'transfers','savings_goals','chat_messages'] loop
    batch := archive->'data'->relation;
    if jsonb_typeof(batch) is distinct from 'array' or exists (
      select from jsonb_array_elements(batch) item
      where (item->>'user_id')::uuid is distinct from owner_id or item->>'id' is null
    ) then raise exception 'Backup must belong to this account'; end if;
    execute format('select count(*) from public.%I where user_id=$1 and id in
      (select (item->>''id'')::uuid from jsonb_array_elements($2) item)',relation)
      into present using owner_id,batch;
    counts := counts || jsonb_build_object(relation,jsonb_build_object(
      'existing',present,'missing',jsonb_array_length(batch)-present));
    if not preview then
      if relation in ('transactions','recurring_transactions') and exists (
        select from jsonb_array_elements(batch) item where item->>'category_id' is not null
        and not exists (select from public.categories where id=(item->>'category_id')::uuid and user_id=owner_id)
      ) then raise exception 'Unresolved category'; end if;
      execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I,$1)
        on conflict(id) do nothing',relation,relation) using batch;
    end if;
  end loop;
  return counts;
end $$;
revoke execute on function public.restore_records(jsonb,boolean) from public;
grant execute on function public.restore_records(jsonb,boolean) to authenticated;
