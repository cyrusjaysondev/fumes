-- =====================================================================
-- Phase 3: Student profiling
--   - Auto-generate qr_code on student insert: base64({lrn, sid})
--   - View v_student_with_section: joined section + grade + adviser
-- =====================================================================

-- ---------------------------------------------------------------------
-- Auto-fill students.qr_code when not provided.
-- DEFAULTs (gen_random_uuid for id, current_date for enrolled_at, etc.)
-- have already been applied by the time BEFORE INSERT triggers fire.
-- ---------------------------------------------------------------------
create or replace function public.set_student_qr_code()
returns trigger
language plpgsql
as $$
declare
  v_payload jsonb;
begin
  if coalesce(new.qr_code, '') = '' then
    v_payload := jsonb_build_object(
      'lrn', new.lrn,
      'sid', new.id::text
    );
    new.qr_code := encode(convert_to(v_payload::text, 'UTF8'), 'base64');
  end if;
  return new;
end;
$$;

create trigger students_set_qr_code
  before insert on public.students
  for each row execute function public.set_student_qr_code();

-- ---------------------------------------------------------------------
-- Convenience view: student with section + grade + adviser
-- ---------------------------------------------------------------------
create or replace view public.v_student_with_section as
select
  s.id,
  s.lrn,
  s.first_name,
  s.middle_name,
  s.last_name,
  s.suffix,
  s.birthdate,
  s.sex,
  s.guardian_name,
  s.guardian_contact,
  s.address,
  s.is_4ps_beneficiary,
  s.qr_code,
  s.status,
  s.enrolled_at,
  s.notes,
  s.created_at,
  s.updated_at,
  sec.id as section_id,
  sec.name as section_name,
  gl.id as grade_level_id,
  gl.name as grade_level_name,
  gl.order_index as grade_order,
  sec.adviser_id,
  adv.full_name as adviser_name,
  sy.id as school_year_id,
  sy.name as school_year_name
from public.students s
left join public.sections sec on sec.id = s.section_id
left join public.grade_levels gl on gl.id = sec.grade_level_id
left join public.profiles adv on adv.id = sec.adviser_id
left join public.school_years sy on sy.id = sec.school_year_id;

grant select on public.v_student_with_section to authenticated;

-- ---------------------------------------------------------------------
-- Bulk attendance sync RPC (used in Phase 4, defined here so the type
-- generator picks it up alongside the rest of Phase 3)
-- ---------------------------------------------------------------------
create or replace function public.sync_attendance(
  p_records jsonb
)
returns table (
  inserted integer,
  duplicates integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer := 0;
  v_duplicates integer := 0;
  v_rec jsonb;
begin
  for v_rec in select * from jsonb_array_elements(p_records)
  loop
    begin
      insert into public.attendance_records (
        session_id, student_id, logged_at, logged_by,
        sync_source, client_logged_id
      ) values (
        (v_rec->>'session_id')::uuid,
        (v_rec->>'student_id')::uuid,
        coalesce((v_rec->>'logged_at')::timestamptz, now()),
        auth.uid(),
        'offline_synced',
        v_rec->>'client_logged_id'
      );
      v_inserted := v_inserted + 1;
    exception when unique_violation then
      v_duplicates := v_duplicates + 1;
    end;
  end loop;
  return query select v_inserted, v_duplicates;
end;
$$;

grant execute on function public.sync_attendance(jsonb) to authenticated;
