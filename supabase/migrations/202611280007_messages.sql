create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.users (id) on delete cascade,
  content varchar(2000) not null check (content ~ '[^[:space:]]'),
  created_at timestamptz(3) not null default clock_timestamp()
);

create index messages_conversation_id_id_idx on public.messages (conversation_id, id);
create index messages_sender_id_idx on public.messages (sender_id);

alter table public.messages enable row level security;
revoke all on table public.messages from anon, authenticated, service_role;
revoke all on sequence public.messages_id_seq from anon, authenticated, service_role;
