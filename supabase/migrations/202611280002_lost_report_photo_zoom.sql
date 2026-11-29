alter table public.lost_pet_reports
  add column photo_zoom integer not null default 100 check (photo_zoom between 100 and 400);
