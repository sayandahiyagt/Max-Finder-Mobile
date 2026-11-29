create type public.report_status as enum ('LOST', 'FOUND', 'REMOVED');
create type public.report_contact_method as enum ('in_app', 'email');

create table public.lost_pet_reports (
  id uuid primary key,
  owner_id uuid not null references public.users (id) on delete cascade,
  status public.report_status not null default 'LOST',
  pet_name varchar(100) not null check (btrim(pet_name) <> ''),
  species varchar(10) not null check (species in ('Dog', 'Cat')),
  breed varchar(100),
  weight_range varchar(30) not null,
  description varchar(2000) not null check (btrim(description) <> ''),
  photo_path text,
  last_seen_at timestamptz(3) not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location_label varchar(255),
  contact_method public.report_contact_method not null,
  contact_email varchar(254),
  contact_instructions varchar(2000),
  created_at timestamptz(3) not null default now(),
  check (
    (contact_method = 'in_app' and contact_email is null) or
    (contact_method = 'email' and contact_email is not null and btrim(contact_email) <> '')
  ),
  check (photo_path is null or split_part(photo_path, '/', 1) = owner_id::text)
);

create index lost_pet_reports_owner_id_idx on public.lost_pet_reports (owner_id);
create unique index lost_pet_reports_photo_path_key on public.lost_pet_reports (photo_path);

alter table public.lost_pet_reports enable row level security;
revoke all on table public.lost_pet_reports from anon, authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lost-pet-images', 'lost-pet-images', false, 4194304,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "Upload own lost report photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'lost-pet-images'
  and storage.foldername(name) = array[(select auth.uid())::text]
  and storage.filename(name) ~ '^[a-f0-9-]{36}[.](jpg|png|webp)$'
);

create policy "Read own lost report photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'lost-pet-images'
  and storage.foldername(name) = array[(select auth.uid())::text]
);

-- A failed submission can clean up its upload without allowing deletion of a published photo.
create function public.can_remove_unpublished_report_photo(path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select storage.foldername(path) = array[(select auth.uid())::text]
    and not exists (select 1 from public.lost_pet_reports where photo_path = path);
$$;

revoke all on function public.can_remove_unpublished_report_photo(text) from public, anon, authenticated, service_role;
grant execute on function public.can_remove_unpublished_report_photo(text) to authenticated;

create policy "Delete own unpublished lost report photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'lost-pet-images'
  and public.can_remove_unpublished_report_photo(name)
);
