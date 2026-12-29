create table public.expense_groups (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references auth.users on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80),
 currency text not null check(currency ~ '^[A-Z]{3}$')
);
create table public.group_members (
 group_id uuid references public.expense_groups on delete cascade,
 member uuid references auth.users on delete cascade,
 nickname text not null check(length(trim(nickname)) between 1 and 60),
 primary key(group_id, member)
);
create table public.group_entries (
 id uuid primary key default gen_random_uuid(),
 group_id uuid references public.expense_groups on delete cascade,
 payer uuid references auth.users on delete set null,
 description text not null,
 shares jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.expense_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_entries enable row level security;
revoke all on public.expense_groups, public.group_members, public.group_entries from anon,authenticated;
grant select on public.expense_groups, public.group_members, public.group_entries to authenticated;

create function public.in_group(g uuid) returns boolean language sql security definer stable set search_path='' as $$
 select exists(select from public.group_members where group_id=g and member=auth.uid())
$$;
create policy read_group on public.expense_groups for select to authenticated using (public.in_group(id));
create policy read_members on public.group_members for select to authenticated using (public.in_group(group_id));
create policy read_entries on public.group_entries for select to authenticated using (public.in_group(group_id));

create function public.manage_group(g uuid, action text, label text, destination uuid, cents bigint, unit text)
returns void language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 allocations jsonb;
begin
 if actor is null then raise exception 'Sign in required'; end if;
 if action='create' then
   insert into public.expense_groups(owner,name,currency) values(actor,label,unit) returning id into g;
   insert into public.group_members values(g,actor,'Organizer');
   return;
 end if;
 if not public.in_group(g) then raise exception 'Membership required'; end if;
 perform 1 from public.expense_groups where id=g for update;
 if action='invite' then
   if not exists(select from public.expense_groups where id=g and owner=actor)
     then raise exception 'Only organizers can add members'; end if;
   insert into public.group_members values(g,destination,label);
   return;
 end if;
 if cents is null or cents<=0 or cents>1000000000 then raise exception 'Invalid amount'; end if;
 if action='pay' then
   select jsonb_object_agg(member::text,
     case when member=actor then cents else 0 end - cents/n -
     case when position<=cents%n then 1 else 0 end)
   into allocations from (select member,count(*) over() n,row_number() over(order by member) position
     from public.group_members where group_id=g) people;
 elsif action='settle' and actor<>destination and exists(select from public.group_members where group_id=g and member=destination) then
   allocations:=jsonb_build_object(actor::text,cents,destination::text,-cents);
 else raise exception 'Invalid group action'; end if;
 insert into public.group_entries(group_id,payer,description,shares) values(g,actor,label,allocations);
end $$;
revoke execute on function public.manage_group(uuid,text,text,uuid,bigint,text) from public;
grant execute on function public.manage_group(uuid,text,text,uuid,bigint,text) to authenticated;
