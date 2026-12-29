alter table public.settings add column starter_categories uuid[];
-- Preserve existing accounts' setup when new preferences are introduced.
update public.settings set starter_categories='{}' where user_id is not null;
