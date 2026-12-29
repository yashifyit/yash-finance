create function public.seed_demo() returns trigger language plpgsql security definer set search_path='' as $$
declare
  food uuid;
  commute uuid;
  month_start date;
begin
  if new.is_anonymous is not true then return new; end if;
  insert into public.categories(user_id,device_id,name,icon,color,budget_limit)
    values(new.id,new.id::text,'Food','utensils','#10B981',5000) returning id into food;
  insert into public.categories(user_id,device_id,name,icon,color,budget_limit)
    values(new.id,new.id::text,'Transport','car','#3B82F6',3000) returning id into commute;
  insert into public.savings_goals(user_id,device_id,name,target_amount,current_amount)
    values(new.id,new.id::text,'Holiday',30000,12700);
  for i in 0..2 loop
    month_start := date_trunc('month', current_date) - make_interval(months=>i);
    insert into public.transactions(user_id,device_id,date,amount,type,category_id,note) values
      (new.id,new.id::text,month_start,45000,'income',null,'Salary'),
      (new.id,new.id::text,least(current_date,month_start+2),2100+i*530,'expense',food,'Groceries'),
      (new.id,new.id::text,least(current_date,month_start+5),850+i*200,'expense',commute,'Metro pass');
  end loop;
  return new;
end $$;
revoke execute on function public.seed_demo() from public;
create trigger balancio_demo after insert on auth.users for each row when (new.is_anonymous is true) execute function public.seed_demo();
