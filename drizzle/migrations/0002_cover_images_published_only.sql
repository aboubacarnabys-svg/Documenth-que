drop policy if exists "Visitors read cover images" on storage.objects;

create policy "Visitors read published cover images" on storage.objects for select to anon
  using (
    bucket_id = 'couvertures'
    and name in (
      select d.cover_path from public.documents d
      where d.status = 'publie' and d.cover_path is not null
    )
  );

create index if not exists documents_cover_path_idx on public.documents (cover_path) where cover_path is not null;