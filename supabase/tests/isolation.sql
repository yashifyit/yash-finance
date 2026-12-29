-- Run on a disposable migrated database. All fixture rows roll back.
begin;
insert into auth.users(id,is_anonymous) values
 ('bb000000-0000-0000-0000-000000000001',true),
 ('bb000000-0000-0000-0000-000000000002',true);
insert into public.chat_messages(user_id,role,content)
 values ('bb000000-0000-0000-0000-000000000002','user','private');
insert into public.accounts(user_id,name,kind)
 values ('bb000000-0000-0000-0000-000000000002','B','Bank');
set local role authenticated;
select set_config('request.jwt.claim.sub','bb000000-0000-0000-0000-000000000001',true);
do $$
declare
 other uuid:='bb000000-0000-0000-0000-000000000002';
 relation text;
 affected integer;
begin
 if (select count(*) from public.transactions where user_id=auth.uid()) <> 9 then
   raise exception 'Own demo entries inaccessible';
 end if;
 foreach relation in array array['transactions','categories','settings','recurring_transactions',
    'savings_goals','goal_history','chat_messages','accounts','transfers'] loop
   execute format('select count(*) from public.%I where user_id=$1',relation) into affected using other;
   if affected<>0 then raise exception 'Read across owners on %',relation; end if;
   begin
     execute format('update public.%I set user_id=user_id where user_id=$1',relation) using other;
     get diagnostics affected=row_count;
     if affected<>0 then raise exception 'Update across owners on %',relation; end if;
   exception when insufficient_privilege then null;
   end;
   begin
     execute format('delete from public.%I where user_id=$1',relation) using other;
     get diagnostics affected=row_count;
     if affected<>0 then raise exception 'Delete across owners on %',relation; end if;
   exception when insufficient_privilege then null;
   end;
 end loop;
end $$;
rollback;
