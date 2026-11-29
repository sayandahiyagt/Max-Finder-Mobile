alter table public.lost_pet_reports
  add column photo_position_x integer not null default 50 check (photo_position_x between 0 and 100),
  add column photo_position_y integer not null default 50 check (photo_position_y between 0 and 100);
