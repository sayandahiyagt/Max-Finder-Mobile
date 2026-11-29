-- Match JavaScript trim() and count UTF-16 units for the 100-character limit.
create function public.signup_display_name(metadata jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(metadata -> 'display_name') = 'string'
      and char_length(name) + char_length(regexp_replace(name, U&'[^\+010000-\+10FFFF]', '', 'g')) between 1 and 100
      and position(E'\r' in name) = 0
      and position(E'\n' in name) = 0
    then name
    else null
  end
  from (
    select btrim(
      metadata ->> 'display_name',
      U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'
    ) as name
  ) normalized;
$$;

create function public.require_signup_display_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.signup_display_name(new.raw_user_meta_data) is null then
    raise exception 'A display name of 1 to 100 characters on one line is required.';
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created_require_display_name
before insert on auth.users
for each row
when (new.email is not null and not new.is_anonymous)
execute function public.require_signup_display_name();

-- Older unconfirmed accounts may not have signup metadata.
create or replace function public.create_confirmed_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, display_name)
  values (new.id, public.signup_display_name(new.raw_user_meta_data))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.signup_display_name(jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.require_signup_display_name() from public, anon, authenticated, service_role;
