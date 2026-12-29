alter table public.savings_goals
  add column monthly_amount numeric(12,2) check (monthly_amount>0),
  add column next_contribution date,
  add column funding_account uuid,
  add column savings_account uuid,
  add foreign key(user_id,funding_account) references public.accounts(user_id,id),
  add foreign key(user_id,savings_account) references public.accounts(user_id,id),
  add constraint paired_accounts check ((funding_account is null and savings_account is null)
    or (funding_account is not null and savings_account is not null and savings_account<>funding_account));

create function public.fund_goals() returns void language plpgsql security invoker set search_path='' as $$
declare
  goal public.savings_goals;
  contribution numeric;
begin
  for goal in select * from public.savings_goals
    where user_id is not null and monthly_amount>0 and next_contribution<=current_date
    and current_amount<target_amount for update skip locked
  loop
    while goal.next_contribution<=current_date and goal.current_amount<goal.target_amount loop
      contribution:=least(goal.monthly_amount,goal.target_amount-goal.current_amount);
      if goal.funding_account is not null then
        insert into public.transfers(user_id,source,destination,amount)
          values(goal.user_id,goal.funding_account,goal.savings_account,contribution);
      end if;
      update public.savings_goals set current_amount=current_amount+contribution,
        next_contribution=(date_trunc('month',next_contribution)+interval '1 month')::date
        where id=goal.id returning * into goal;
    end loop;
    if goal.current_amount>=goal.target_amount then
      update public.savings_goals set next_contribution=null where id=goal.id;
    end if;
  end loop;
end $$;
revoke execute on function public.fund_goals() from public,anon,authenticated;
select cron.schedule('balancio-goals','10 0 * * *','select public.fund_goals()');
