-- =====================================================================
-- Phase 3 polish — close FR-3.7 (cycle eligibility from baseline)
-- =====================================================================

-- ---------------------------------------------------------------------
-- v_student_eligibility — one row per student with baseline / eligibility.
--
-- A student is "eligible for cycle" once a pre_feeding health record
-- exists. The capstone uses this for soft enforcement: scan/attendance
-- pages warn before logging an ineligible student, and the student list
-- surfaces a badge so coordinators can spot gaps quickly.
-- ---------------------------------------------------------------------
create or replace view public.v_student_eligibility as
select
  s.id as student_id,
  s.lrn,
  exists(
    select 1 from public.health_records h
    where h.student_id = s.id and h.assessment_phase = 'pre_feeding'
  ) as has_baseline,
  (
    select max(h.measurement_date)
    from public.health_records h
    where h.student_id = s.id and h.assessment_phase = 'pre_feeding'
  ) as last_baseline_at,
  (
    select count(*) from public.health_records h
    where h.student_id = s.id
  ) as total_records
from public.students s;

grant select on public.v_student_eligibility to authenticated;

-- ---------------------------------------------------------------------
-- student_has_baseline(student_id) — convenience predicate the client
-- can call before scan/attendance. Equivalent to looking up the view but
-- a lot cheaper for single-row checks.
-- ---------------------------------------------------------------------
create or replace function public.student_has_baseline(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1 from public.health_records
    where student_id = p_student_id
      and assessment_phase = 'pre_feeding'
  );
$$;

revoke all on function public.student_has_baseline(uuid) from public;
grant execute on function public.student_has_baseline(uuid) to authenticated;
