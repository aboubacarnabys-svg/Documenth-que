-- The first account whose e-mail address is confirmed becomes the administrator.
create or replace function public.handle_new_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is not null then
    perform pg_advisory_xact_lock(hashtext('documentheque_first_admin'));
    if not exists (select 1 from public.user_roles where role = 'admin') then
      insert into public.user_roles (user_id, role) values (new.id, 'admin');
    end if;
  end if;
  return new;
end $$;

create trigger on_auth_user_confirmed_assign_role
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.handle_new_user_role();

-- Once an administrator exists, no new account can be created.
create or replace function public.block_signup_when_admin_exists()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.user_roles where role = 'admin') then
    raise exception 'Les inscriptions sont fermées.';
  end if;
  return new;
end $$;

create trigger block_signup_when_admin_exists
  before insert on auth.users
  for each row
  execute function public.block_signup_when_admin_exists();

revoke execute on function public.block_signup_when_admin_exists() from public, anon, authenticated;
revoke execute on function public.handle_new_user_role() from public, anon, authenticated;