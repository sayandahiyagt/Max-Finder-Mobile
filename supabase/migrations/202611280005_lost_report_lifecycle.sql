alter table public.lost_pet_reports
  add column found_at timestamptz(3),
  add column removed_at timestamptz(3),
  add column reunion_consent_at timestamptz(3),
  add constraint lost_report_found_time check (found_at is null or status <> 'LOST'),
  add constraint lost_report_removed_time check (
    removed_at is null or (status = 'REMOVED' and (found_at is null or removed_at >= found_at))
  ),
  add constraint lost_report_reunion_consent check (
    reunion_consent_at is null or (
      found_at is not null and reunion_consent_at >= found_at
      and (removed_at is null or reunion_consent_at <= removed_at)
    )
  );
