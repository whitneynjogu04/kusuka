-- 007: let braiders upload photos/videos to the "portfolio" bucket,
-- but only into their own folder (named after their user id).
-- The bucket is public, so anyone can VIEW the files by link.

drop policy if exists "braiders upload own portfolio" on storage.objects;
create policy "braiders upload own portfolio" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portfolio' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "braiders delete own portfolio" on storage.objects;
create policy "braiders delete own portfolio" on storage.objects
  for delete to authenticated
  using (bucket_id = 'portfolio' and (storage.foldername(name))[1] = auth.uid()::text);
