create policy "Visitors read cover images" on storage.objects for select to anon
  using (bucket_id = 'couvertures');