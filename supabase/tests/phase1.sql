-- Run on a disposable database after the full migration chain.
begin;
do $$
begin
  if (select count(*) from cron.job where active and
      (jobname, schedule) in (('balancio-post-due','5 0 * * *'),('balancio-goals','10 0 * * *'))) <> 2 then
    raise exception 'Expected both scheduled jobs';
  end if;
  if not exists (select from storage.buckets where id='receipts' and public=false and file_size_limit=5242880)
     or not exists (select from pg_policies where schemaname='storage' and tablename='objects'
       and policyname='private_receipts') then
    raise exception 'Receipt bucket or ownership policy missing';
  end if;
  if has_function_privilege('anon','public.reserve_chat()','EXECUTE') or
     has_table_privilege('authenticated','public.chat_usage','UPDATE') or
     has_table_privilege('authenticated','public.accounts','DELETE') or
     has_table_privilege('authenticated','public.transfers','UPDATE') then
    raise exception 'Unexpected client privileges';
  end if;
end $$;

insert into auth.users(id,is_anonymous) values
  ('bb000000-0000-0000-0000-000000000003',false),
  ('bb000000-0000-0000-0000-000000000004',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','bb000000-0000-0000-0000-000000000003',true);
do $$
declare
  bank uuid;
  wallet uuid;
  group_key uuid;
  other uuid := 'bb000000-0000-0000-0000-000000000004';
begin
  insert into public.settings(user_id,device_id) values(auth.uid(),auth.uid()::text);
  if (select budget_plan from public.settings) is distinct from '{}'::jsonb then
    raise exception 'Missing default budget plan';
  end if;
  insert into public.accounts(name,kind,opening) values ('Test bank','Bank',100) returning id into bank;
  insert into public.accounts(name,kind) values ('Test wallet','Wallet') returning id into wallet;
  insert into public.transfers(source,destination,amount) values(bank,wallet,10);
  insert into public.transactions(user_id,device_id,account_id,type,amount,original_amount,
    original_currency,conversion_rate,repeat_frequency,date)
    values(auth.uid(),auth.uid()::text,bank,'expense',20,2,'USD',10,'monthly',current_date);
  if (select balance from public.account_balances() where id=bank) is distinct from 70::numeric
     or (select total from public.spending_summary(current_date,current_date)) is distinct from 20::numeric
     or (select account_id from public.recurring_transactions) is distinct from bank then
    raise exception 'Ledger, summary or recurring account inconsistent';
  end if;
  if not public.reserve_chat() then raise exception 'Chat quota unavailable'; end if;
  perform public.manage_group(null,'create','Test group',null,0,'INR');
  select id into strict group_key from public.expense_groups;
  perform public.manage_group(group_key,'pay','Test entry',null,100,'INR');
  if (select count(*) from public.group_entries) <> 1 then raise exception 'Group entry missing'; end if;
  begin
    insert into public.chat_messages(user_id,role,content) values(other,'user','test');
    raise exception 'Cross-owner chat write accepted';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',other::text,true);
  if exists(select from public.expense_groups) or exists(select from public.group_entries)
     or exists(select from public.group_members) or exists(select from public.account_balances())
     or exists(select from public.transfers) or exists(select from public.recurring_transactions)
     or exists(select from public.settings) or exists(select from public.spending_summary(current_date,current_date)) then
    raise exception 'Private data visible to unrelated user';
  end if;
end $$;
rollback;
