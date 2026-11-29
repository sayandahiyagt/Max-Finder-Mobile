create table public.users (
  id uuid primary key references auth.users (id) on delete cascade
);

alter table public.users enable row level security;
revoke all on table public.users from anon, authenticated, service_role;

create function public.create_confirmed_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_confirmed
after insert or update of email_confirmed_at on auth.users
for each row
when (new.email is not null and new.email_confirmed_at is not null and not new.is_anonymous)
execute function public.create_confirmed_user();

revoke execute on function public.create_confirmed_user() from public, anon, authenticated, service_role;
