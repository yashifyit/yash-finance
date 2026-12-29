-- Preserve each occurrence's scheduled date even when its posting date is edited.
alter table public.transactions add column occurrence_date date;
create unique index recurring_post on public.transactions(recurring_id, occurrence_date);
create function public.next_occurrence(anchor_date date, due date, cadence text)
returns date language sql immutable as $$
  select case cadence
    when 'daily' then due + 1
    when 'weekly' then due + 7
    when 'monthly' then (anchor_date + make_interval(months =>
      (extract(year from due)::int - extract(year from anchor_date)::int)*12 +
      extract(month from due)::int - extract(month from anchor_date)::int + 1))::date
    when 'yearly' then (anchor_date + make_interval(years =>
      extract(year from due)::int - extract(year from anchor_date)::int + 1))::date
  end
$$;

create function public.post_due() returns void language plpgsql security invoker set search_path = '' as $$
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
      insert into public.transactions(user_id,device_id,type,amount,note,category_id,date,is_recurring,recurring_id,occurrence_date)
      values(item.user_id,item.device_id,item.type,item.amount,item.note,item.category_id,due,true,item.id,due)
      on conflict (recurring_id,occurrence_date) do nothing;
      posted := due;
      due := public.next_occurrence(item.start_date, due, item.frequency);
      if due <= posted then raise exception 'Invalid schedule'; end if;
    end loop;
    update public.recurring_transactions set next_due_date = due, last_processed_date = posted where id = item.id;
  end loop;
end $$;
revoke execute on function public.post_due() from public, anon, authenticated;
create extension if not exists pg_cron;
select cron.schedule('balancio-post-due', '5 0 * * *', 'select public.post_due()');

-- Create the schedule in the same transaction as the original entry.
alter table public.transactions add column repeat_frequency text
  check(repeat_frequency in ('daily','weekly','monthly','yearly'));
create function public.schedule_entry() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.repeat_frequency is not null and new.recurring_id is null then
    insert into public.recurring_transactions(user_id,device_id,type,amount,category_id,note,frequency,start_date,next_due_date,last_processed_date)
    values(new.user_id,new.device_id,new.type,new.amount,new.category_id,new.note,new.repeat_frequency,new.date,
      public.next_occurrence(new.date,new.date,new.repeat_frequency),new.date)
    returning id into new.recurring_id;
    new.is_recurring := true;
    new.occurrence_date := new.date;
  end if;
  return new;
end $$;
create trigger schedule_entry before insert on public.transactions
for each row execute function public.schedule_entry();
