create table public.geocoding_gate (
  id boolean primary key check (id),
  available_at timestamptz(3) not null
);
insert into public.geocoding_gate (id, available_at) values (true, to_timestamp(0));

create table public.geocoding_cache (
  key text primary key,
  places jsonb not null check (jsonb_typeof(places) = 'array'),
  expires_at timestamptz(3) not null
);

alter table public.geocoding_gate enable row level security;
alter table public.geocoding_cache enable row level security;
revoke all on table public.geocoding_gate, public.geocoding_cache from anon, authenticated, service_role;
