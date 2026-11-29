create table public.conversations (
  id uuid primary key,
  report_id uuid not null references public.lost_pet_reports (id) on delete cascade,
  finder_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz(3) not null default now(),
  unique (report_id, finder_id)
);

create index conversations_finder_id_idx on public.conversations (finder_id);

alter table public.conversations enable row level security;
revoke all on table public.conversations from anon, authenticated, service_role;
