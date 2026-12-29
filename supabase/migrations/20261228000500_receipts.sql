insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('receipts','receipts',false,5242880,array['image/png','image/jpeg','image/webp']);
create policy private_receipts on storage.objects for all to authenticated
using (bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text);
