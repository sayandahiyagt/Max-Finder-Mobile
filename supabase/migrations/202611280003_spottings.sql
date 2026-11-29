create table public.spottings (
  id uuid primary key,
  species varchar(10) not null check (species in ('Dog', 'Cat')),
  breed varchar(100),
  weight_range varchar(30),
  description varchar(2000),
  distinguishing_characteristics varchar(2000),
  spotted_at timestamptz(3) not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  location_label varchar(255) not null check (btrim(location_label) <> ''),
  photo_path text not null unique check (split_part(photo_path, '/', 1) = id::text),
  photo_position_x integer not null default 50 check (photo_position_x between 0 and 100),
  photo_position_y integer not null default 50 check (photo_position_y between 0 and 100),
  photo_zoom integer not null default 100 check (photo_zoom between 100 and 400),
  created_at timestamptz(3) not null default now()
);

alter table public.spottings enable row level security;
revoke all on table public.spottings from anon, authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spotting-images', 'spotting-images', false, 4194304, array['image/jpeg', 'image/png', 'image/webp']);
