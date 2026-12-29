create table public.goal_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  goal_id uuid not null references public.savings_goals on delete cascade,
  amount numeric not null,
  opening boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.goal_history enable row level security;
revoke all on public.goal_history from anon,authenticated;
grant select on public.goal_history to authenticated;
create policy own_history on public.goal_history for select to authenticated using (user_id=auth.uid());
insert into public.goal_history(user_id,goal_id,amount,opening)
select user_id,id,current_amount,true from public.savings_goals where user_id is not null;
create function public.record_goal_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.user_id is not null and new.current_amount is distinct from old.current_amount then
    insert into public.goal_history(user_id,goal_id,amount,opening)
    values(new.user_id,new.id,new.current_amount-coalesce(old.current_amount,0),tg_op='INSERT');
  end if;
  return new;
end $$;
create trigger goal_activity after insert or update of current_amount on public.savings_goals
for each row execute function public.record_goal_change();
create function public.goal_status() returns trigger language plpgsql as $$
begin
  new.is_completed := new.current_amount >= new.target_amount;
  return new;
end $$;
create trigger goal_status before insert or update on public.savings_goals
for each row execute function public.goal_status();
alter table public.settings add column budget_plan jsonb not null default '{}';
