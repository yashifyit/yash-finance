alter table public.transactions add column import_key text, add unique(user_id,import_key);
