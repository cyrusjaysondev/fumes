-- =====================================================================
-- Phase 3 hard-test fixes:
--   • Edits to height/weight/measurement_date now recompute age_in_months
--     and nutritional_status (BEFORE UPDATE trigger).
--   • Reject health_records with a future measurement_date.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Block future measurement_date.
--    Use NOT VALID + VALIDATE so the migration still applies if any
--    pre-existing rows happen to violate (none in seed today).
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.health_records'::regclass
      and conname = 'health_records_measurement_date_not_future'
  ) then
    alter table public.health_records
      add constraint health_records_measurement_date_not_future
      check (measurement_date <= current_date) not valid;
    -- Validate now so future violators are rejected.
    alter table public.health_records
      validate constraint health_records_measurement_date_not_future;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Recompute trigger: age_in_months + nutritional_status on UPDATE.
--    Reuses the same logic as fill_health_record_defaults so insert/update
--    paths produce identical values for the same inputs.
-- ---------------------------------------------------------------------
create or replace function public.recompute_health_record_on_update()
returns trigger
language plpgsql
as $$
declare
  v_birth date;
  v_sex public.sex_t;
  v_bmi numeric;
begin
  -- Only do work when measurement-relevant fields changed.
  if new.height_cm is not distinct from old.height_cm
     and new.weight_kg is not distinct from old.weight_kg
     and new.measurement_date is not distinct from old.measurement_date
     and new.student_id is not distinct from old.student_id then
    return new;
  end if;

  select s.birthdate, s.sex into v_birth, v_sex
  from public.students s
  where s.id = new.student_id;

  new.age_in_months := public.age_in_months(v_birth, new.measurement_date);

  if new.height_cm is not null and new.height_cm > 0 then
    v_bmi := round(
      (new.weight_kg / ((new.height_cm/100) * (new.height_cm/100)))::numeric,
      2
    );
  end if;

  -- Recompute classification only when the user did NOT explicitly
  -- override it in this same update (to allow manual corrections).
  if new.nutritional_status is not distinct from old.nutritional_status then
    new.nutritional_status := public.classify_nutritional_status(
      new.age_in_months, v_sex, v_bmi
    );
  end if;

  return new;
end;
$$;

drop trigger if exists health_records_recompute on public.health_records;
create trigger health_records_recompute
  before update on public.health_records
  for each row execute function public.recompute_health_record_on_update();
