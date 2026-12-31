-- Reconcile the manually installed ledger objects without resetting their data.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.chat_messages enable row level security;
create index if not exists chat_history on public.chat_messages(user_id, created_at, id);
revoke all on public.chat_messages from anon, authenticated;
grant select, insert, delete on public.chat_messages to authenticated;
-- The restored database used separate policies for these same three operations.
drop policy if exists "Users can read own chat messages" on public.chat_messages;
drop policy if exists "Users can insert own chat messages" on public.chat_messages;
drop policy if exists "Users can delete own chat messages" on public.chat_messages;
drop policy if exists chat_owner on public.chat_messages;
create policy chat_owner on public.chat_messages for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.chat_usage (
  user_id uuid primary key references auth.users on delete cascade,
  usage_day date not null,
  requests integer not null
);
alter table public.chat_usage enable row level security;
revoke all on public.chat_usage from anon, authenticated;
create or replace function public.reserve_chat() returns boolean
language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  insert into public.chat_usage as usage(user_id, usage_day, requests)
  values(auth.uid(), today, 1)
  on conflict(user_id) do update set usage_day = today,
    requests = case when usage.usage_day = today then usage.requests + 1 else 1 end
  where usage.usage_day <> today or usage.requests < 30;
  return found;
end $$;
revoke execute on function public.reserve_chat() from public, anon;
grant execute on function public.reserve_chat() to authenticated;

create or replace function public.adjust_goal(goal_id uuid, delta numeric) returns numeric
language plpgsql security invoker set search_path = '' as $$
declare balance numeric;
begin
  update public.savings_goals set current_amount = round(current_amount + delta, 2),
    is_completed = round(current_amount + delta, 2) >= target_amount
  where id = goal_id and user_id = auth.uid() and current_amount + delta >= 0
  returning current_amount into balance;
  if not found then raise exception 'Goal unavailable or insufficient savings'; end if;
  return balance;
end $$;

alter table public.transactions add column if not exists merchant text, add column if not exists tags text[] not null default '{}';
create index if not exists ledger_by_user_date on public.transactions(user_id, date desc, created_at desc, id);
create or replace function public.spending_summary(first_day date, through_day date)
returns table(month text, category text, kind text, total numeric)
language sql stable security invoker set search_path = '' as $$
  select to_char(t.date,'YYYY-MM'), coalesce(c.name,'Uncategorized'), t.type, sum(t.amount)
  from public.transactions t left join public.categories c on c.id=t.category_id
  where t.user_id=auth.uid() and t.date between first_day and through_day
  group by 1,2,3 order by 1,2,3
$$;
