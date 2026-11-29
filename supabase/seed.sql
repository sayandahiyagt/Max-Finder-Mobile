-- Local-only fixture; no application tables or user data in A01.
insert into storage.buckets (id, name, public)
values ('a01-local-fixture', 'a01-local-fixture', false)
on conflict (id) do nothing;
