create table public.accounts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null check (length(trim(name)) between 1 and 80),
 kind text not null check (kind in ('Cash','Bank','Wallet')),
 opening numeric(14,2) not null default 0,
 unique(user_id,id), unique(user_id,name)
);
create table public.transfers (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 source uuid not null, destination uuid not null,
 amount numeric(14,2) not null check (amount>0),
 created_at timestamptz not null default now(),
 check(source <> destination),
 foreign key(user_id,source) references public.accounts(user_id,id),
 foreign key(user_id,destination) references public.accounts(user_id,id)
);
alter table public.accounts enable row level security;
alter table public.transfers enable row level security;
create policy account_owner on public.accounts for all to authenticated using (auth.uid()=user_id) with check(auth.uid()=user_id);
create policy transfer_owner on public.transfers for all to authenticated using (auth.uid()=user_id) with check(auth.uid()=user_id);
revoke all on public.accounts, public.transfers from anon, authenticated;
grant select,insert,update on public.accounts to authenticated;
grant select,insert,delete on public.transfers to authenticated;
alter table public.transactions add column account_id uuid,
  add foreign key(user_id,account_id) references public.accounts(user_id,id);
alter table public.recurring_transactions add column account_id uuid,
  add foreign key(user_id,account_id) references public.accounts(user_id,id);
create function public.sync_recurring_account() returns trigger language plpgsql set search_path='' as $$
begin
  if new.recurring_id is not null and new.repeat_frequency is not null then
    update public.recurring_transactions set account_id=new.account_id where id=new.recurring_id and user_id=new.user_id;
  end if;
  return new;
end $$;
create trigger sync_recurring_account after insert on public.transactions for each row execute function public.sync_recurring_account();
create function public.account_balances() returns table(id uuid,name text,balance numeric)
language sql stable security invoker set search_path='' as $$
  select a.id,a.name,a.opening+
    coalesce((select sum(case when t.type='income' then t.amount else -t.amount end)
      from public.transactions t where t.account_id=a.id and t.user_id=a.user_id),0)+
    coalesce((select sum(case when x.destination=a.id then x.amount else -x.amount end)
      from public.transfers x where x.user_id=a.user_id and a.id in (x.source,x.destination)),0)
  from public.accounts a where a.user_id=auth.uid() order by a.name
$$;
create or replace function public.post_due() returns void language plpgsql security invoker set search_path = '' as $$
declare
  item public.recurring_transactions;
  due date;
  posted date;
begin
  for item in select * from public.recurring_transactions
    where is_active and user_id is not null and next_due_date <= current_date
    for update skip locked
  loop
    due := item.next_due_date;
    while due <= current_date loop
      insert into public.transactions(user_id,device_id,type,amount,note,category_id,date,is_recurring,recurring_id,occurrence_date,account_id)
      values(item.user_id,item.device_id,item.type,item.amount,item.note,item.category_id,due,true,item.id,due,item.account_id)
      on conflict (recurring_id,occurrence_date) do nothing;
      posted := due;
      due := public.next_occurrence(item.start_date, due, item.frequency);
      if due <= posted then raise exception 'Invalid schedule'; end if;
    end loop;
    update public.recurring_transactions set next_due_date = due, last_processed_date = posted where id = item.id;
  end loop;
end $$;
revoke execute on function public.post_due() from public, anon, authenticated;
