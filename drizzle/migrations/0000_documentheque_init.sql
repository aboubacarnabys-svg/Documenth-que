-- ===== Roles =====
create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'admin')
$$;
revoke execute on function public.admin_exists() from public;
grant execute on function public.admin_exists() to anon, authenticated, service_role;

-- The very first account becomes the administrator; later accounts get no role.
create or replace function public.handle_new_user_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user_role() from public, anon, authenticated;
create trigger on_auth_user_created_assign_role
  after insert on auth.users for each row execute function public.handle_new_user_role();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- ===== Categories =====
create type public.category_kind as enum ('matiere', 'type', 'niveau');
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  kind public.category_kind not null,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, name)
);
grant select on public.categories to anon;
grant select, insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "Public reads categories" on public.categories for select to anon using (true);
create policy "Signed-in reads categories" on public.categories for select to authenticated using (true);
create policy "Admin inserts categories" on public.categories for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates categories" on public.categories for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes categories" on public.categories for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Documents =====
create type public.document_status as enum ('brouillon', 'publie');
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  subject_id uuid references public.categories(id) on delete set null,
  type_id uuid references public.categories(id) on delete set null,
  level_id uuid references public.categories(id) on delete set null,
  price_gnf integer not null default 0 check (price_gnf >= 0),
  cover_path text,
  status public.document_status not null default 'brouillon',
  is_featured boolean not null default false,
  is_example boolean not null default false,
  has_file boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_subject_id_idx on public.documents (subject_id);
create index documents_type_id_idx on public.documents (type_id);
create index documents_level_id_idx on public.documents (level_id);
create index documents_status_created_idx on public.documents (status, created_at desc);
grant select on public.documents to anon;
grant select, insert, update, delete on public.documents to authenticated;
grant all on public.documents to service_role;
alter table public.documents enable row level security;
create policy "Public reads published documents" on public.documents for select to anon
  using (status = 'publie');
create policy "Signed-in reads published, admin reads all" on public.documents for select to authenticated
  using (status = 'publie' or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin inserts documents" on public.documents for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates documents" on public.documents for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes documents" on public.documents for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create trigger documents_set_updated_at before update on public.documents
  for each row execute function public.set_updated_at();

-- ===== Private PDF locations =====
create table public.document_files (
  document_id uuid primary key references public.documents(id) on delete cascade,
  file_path text not null,
  file_name text not null,
  size_bytes bigint not null default 0,
  uploaded_at timestamptz not null default now()
);
grant select, insert, update, delete on public.document_files to authenticated;
grant all on public.document_files to service_role;
alter table public.document_files enable row level security;
create policy "Admin manages document files" on public.document_files for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.sync_document_has_file()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update public.documents set has_file = false where id = old.document_id;
    return old;
  end if;
  update public.documents set has_file = true where id = new.document_id;
  return new;
end $$;
revoke execute on function public.sync_document_has_file() from public, anon, authenticated;
create trigger document_files_sync after insert or delete on public.document_files
  for each row execute function public.sync_document_has_file();

-- ===== Orders =====
create type public.order_status as enum ('en_attente', 'a_verifier', 'paye', 'rejete', 'livre');

create or replace function public.generate_order_number()
returns text language plpgsql volatile set search_path = public as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := 'DOC-';
begin
  for i in 1..6 loop
    result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return result;
end $$;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default public.generate_order_number(),
  document_id uuid references public.documents(id) on delete set null,
  document_title text not null,
  amount_gnf integer not null check (amount_gnf >= 0),
  customer_name text not null,
  customer_phone text not null,
  status public.order_status not null default 'en_attente',
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  validated_at timestamptz,
  delivered_at timestamptz
);
create index orders_document_id_idx on public.orders (document_id);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_customer_phone_idx on public.orders (customer_phone);
grant select, insert, update, delete on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "Admin manages orders" on public.orders for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.orders_before_update()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  if new.status is distinct from old.status then
    if new.status = 'paye' then new.validated_at = now(); end if;
    if new.status = 'livre' then
      new.delivered_at = now();
      if new.validated_at is null then new.validated_at = now(); end if;
    end if;
  end if;
  return new;
end $$;
create trigger orders_before_update before update on public.orders
  for each row execute function public.orders_before_update();

-- ===== Payment proofs =====
create table public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  declared_amount_gnf integer not null check (declared_amount_gnf >= 0),
  reference text not null,
  proof_path text,
  created_at timestamptz not null default now()
);
create index payment_proofs_order_id_idx on public.payment_proofs (order_id, created_at desc);
grant select, insert, update, delete on public.payment_proofs to authenticated;
grant all on public.payment_proofs to service_role;
alter table public.payment_proofs enable row level security;
create policy "Admin manages payment proofs" on public.payment_proofs for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Download links =====
create table public.download_links (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  expires_at timestamptz not null default (now() + interval '72 hours'),
  max_downloads integer not null default 3,
  download_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index download_links_order_id_idx on public.download_links (order_id, created_at desc);
grant select, insert, update, delete on public.download_links to authenticated;
grant all on public.download_links to service_role;
alter table public.download_links enable row level security;
create policy "Admin manages download links" on public.download_links for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- A link can only exist for a paid order whose document has a PDF.
create or replace function public.download_links_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  o record;
begin
  select status, document_id into o from public.orders where id = new.order_id;
  if o is null or o.status not in ('paye', 'livre') then
    raise exception 'Le paiement de cette commande n''a pas été validé.';
  end if;
  if o.document_id is null or not exists (select 1 from public.document_files f where f.document_id = o.document_id) then
    raise exception 'Aucun fichier PDF n''est associé à ce document.';
  end if;
  return new;
end $$;
revoke execute on function public.download_links_before_insert() from public, anon, authenticated;
create trigger download_links_before_insert before insert on public.download_links
  for each row execute function public.download_links_before_insert();

-- ===== Site settings (single row) =====
create table public.site_settings (
  id boolean primary key default true check (id),
  whatsapp_number text not null,
  orange_money_number text not null,
  orange_money_holder text not null default '',
  facebook_url text not null default '',
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon;
grant select, update on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "Public reads settings" on public.site_settings for select to anon using (true);
create policy "Signed-in reads settings" on public.site_settings for select to authenticated using (true);
create policy "Admin updates settings" on public.site_settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create trigger site_settings_set_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

-- ===== Admin reporting (RLS applies: non-admins get zeros) =====
create or replace function public.admin_stats()
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'documents', (select count(*) from public.documents),
    'published', (select count(*) from public.documents where status = 'publie'),
    'missing_files', (select count(*) from public.documents where status = 'publie' and not has_file and not is_example),
    'orders', (select count(*) from public.orders),
    'pending', (select count(*) from public.orders where status = 'en_attente'),
    'to_verify', (select count(*) from public.orders where status = 'a_verifier'),
    'sales', (select count(*) from public.orders where status in ('paye', 'livre')),
    'revenue', (select coalesce(sum(amount_gnf), 0) from public.orders where status in ('paye', 'livre'))
  )
$$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated, service_role;

create view public.customers with (security_invoker = on) as
  select
    customer_phone,
    max(customer_name) as customer_name,
    count(*) as orders_count,
    count(*) filter (where status in ('paye', 'livre')) as paid_count,
    coalesce(sum(amount_gnf) filter (where status in ('paye', 'livre')), 0) as total_paid_gnf,
    max(created_at) as last_order_at
  from public.orders
  group by customer_phone;
grant select on public.customers to authenticated;
grant select on public.customers to service_role;

-- ===== Storage: admin-only access to files =====
create policy "Admin reads managed files" on storage.objects for select to authenticated
  using (bucket_id in ('documents', 'preuves', 'couvertures') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin uploads managed files" on storage.objects for insert to authenticated
  with check (bucket_id in ('documents', 'couvertures') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin updates managed files" on storage.objects for update to authenticated
  using (bucket_id in ('documents', 'couvertures') and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id in ('documents', 'couvertures') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin deletes managed files" on storage.objects for delete to authenticated
  using (bucket_id in ('documents', 'preuves', 'couvertures') and (select public.has_role((select auth.uid()), 'admin')));

-- ===== Seed data =====
insert into public.site_settings (id, whatsapp_number, orange_money_number, facebook_url)
values (true, '224628441618', '628 44 16 18', 'https://www.facebook.com/share/1KUfJSXwjQ/');

insert into public.categories (id, kind, name, sort_order) values
  ('10000000-0000-0000-0000-000000000001', 'matiere', 'Français', 1),
  ('10000000-0000-0000-0000-000000000002', 'matiere', 'Philosophie', 2),
  ('10000000-0000-0000-0000-000000000003', 'matiere', 'Histoire', 3),
  ('10000000-0000-0000-0000-000000000004', 'matiere', 'Géographie', 4),
  ('10000000-0000-0000-0000-000000000005', 'matiere', 'Chimie', 5),
  ('10000000-0000-0000-0000-000000000006', 'matiere', 'Biologie', 6),
  ('10000000-0000-0000-0000-000000000007', 'matiere', 'Physique', 7),
  ('10000000-0000-0000-0000-000000000008', 'matiere', 'Mathématiques', 8),
  ('20000000-0000-0000-0000-000000000001', 'type', 'Programmes scolaires', 1),
  ('20000000-0000-0000-0000-000000000002', 'type', 'Cours', 2),
  ('20000000-0000-0000-0000-000000000003', 'type', 'Fiches pédagogiques', 3),
  ('20000000-0000-0000-0000-000000000004', 'type', 'Sujets d''examens', 4),
  ('20000000-0000-0000-0000-000000000005', 'type', 'Corrigés', 5),
  ('20000000-0000-0000-0000-000000000006', 'type', 'Romans', 6),
  ('20000000-0000-0000-0000-000000000007', 'type', 'Livres numériques', 7),
  ('20000000-0000-0000-0000-000000000008', 'type', 'Œuvres littéraires', 8),
  ('20000000-0000-0000-0000-000000000009', 'type', 'Autres lectures éducatives', 9),
  ('30000000-0000-0000-0000-000000000001', 'niveau', 'CP1', 1),
  ('30000000-0000-0000-0000-000000000002', 'niveau', 'CP2', 2),
  ('30000000-0000-0000-0000-000000000003', 'niveau', 'CE1', 3),
  ('30000000-0000-0000-0000-000000000004', 'niveau', 'CE2', 4),
  ('30000000-0000-0000-0000-000000000005', 'niveau', 'CM1', 5),
  ('30000000-0000-0000-0000-000000000006', 'niveau', 'CM2', 6),
  ('30000000-0000-0000-0000-000000000007', 'niveau', '7e année', 7),
  ('30000000-0000-0000-0000-000000000008', 'niveau', '8e année', 8),
  ('30000000-0000-0000-0000-000000000009', 'niveau', '9e année', 9),
  ('30000000-0000-0000-0000-000000000010', 'niveau', '10e année', 10),
  ('30000000-0000-0000-0000-000000000011', 'niveau', '11e année', 11),
  ('30000000-0000-0000-0000-000000000012', 'niveau', '12e année', 12),
  ('30000000-0000-0000-0000-000000000013', 'niveau', 'Terminale', 13),
  ('30000000-0000-0000-0000-000000000014', 'niveau', 'Université', 14),
  ('30000000-0000-0000-0000-000000000015', 'niveau', 'Tous niveaux', 15);

insert into public.documents (title, description, type_id, level_id, price_gnf, status, is_featured, created_at) values
  ('Programme scolaire CP1', 'Programme scolaire de la classe de CP1 (enseignement primaire), au format PDF.', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 40000, 'publie', true, now() - interval '6 minutes'),
  ('Programme scolaire CP2', 'Programme scolaire de la classe de CP2 (enseignement primaire), au format PDF.', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 40000, 'publie', true, now() - interval '5 minutes'),
  ('Programme scolaire CE1', 'Programme scolaire de la classe de CE1 (enseignement primaire), au format PDF.', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 40000, 'publie', true, now() - interval '4 minutes'),
  ('Programme scolaire CE2', 'Programme scolaire de la classe de CE2 (enseignement primaire), au format PDF.', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000004', 40000, 'publie', true, now() - interval '3 minutes'),
  ('Programme scolaire CM1', 'Programme scolaire de la classe de CM1 (enseignement primaire), au format PDF.', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000005', 40000, 'publie', true, now() - interval '2 minutes'),
  ('Programme scolaire CM2', 'Programme scolaire de la classe de CM2 (enseignement primaire), au format PDF.', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000006', 40000, 'publie', true, now() - interval '1 minute');

insert into public.documents (title, description, subject_id, type_id, level_id, price_gnf, status, is_example, created_at) values
  ('Exemple — Cours de mathématiques : les fractions', 'Ceci est un document d''exemple servant à montrer la présentation du catalogue. Il n''est pas en vente.', '10000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000010', 15000, 'publie', true, now() - interval '1 day'),
  ('Exemple — Sujet d''examen de philosophie', 'Ceci est un document d''exemple servant à montrer la présentation du catalogue. Il n''est pas en vente.', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000013', 10000, 'publie', true, now() - interval '2 days'),
  ('Exemple — Roman pour jeunes lecteurs', 'Ceci est un document d''exemple servant à montrer la présentation du catalogue. Il n''est pas en vente.', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000015', 20000, 'publie', true, now() - interval '3 days');