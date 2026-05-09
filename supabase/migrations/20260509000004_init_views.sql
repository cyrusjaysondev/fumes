-- =====================================================================
-- 04: Reporting views
-- =====================================================================

-- Latest health record per student
create or replace view public.v_student_latest_health as
select distinct on (h.student_id)
  h.student_id,
  s.lrn,
  s.first_name,
  s.last_name,
  s.sex,
  s.section_id,
  h.measurement_date,
  h.height_cm,
  h.weight_kg,
  h.bmi,
  h.age_in_months,
  h.nutritional_status,
  h.assessment_phase
from public.health_records h
join public.students s on s.id = h.student_id
order by h.student_id, h.measurement_date desc, h.created_at desc;

-- Daily attendance summary per session
create or replace view public.v_session_attendance_summary as
select
  fs.id as session_id,
  fs.session_date,
  fs.cycle_id,
  fs.meal_type,
  fs.menu,
  count(ar.id) as students_present,
  (
    select count(*)
    from public.students st
    where st.status = 'active'
  ) as enrolled_active
from public.feeding_sessions fs
left join public.attendance_records ar on ar.session_id = fs.id
group by fs.id;

-- Inventory snapshot with low-stock flag
create or replace view public.v_inventory_status as
select
  i.id,
  i.name,
  c.name as category,
  i.unit,
  i.current_stock,
  i.minimum_threshold,
  case
    when i.current_stock <= 0 then 'out_of_stock'
    when i.current_stock <= i.minimum_threshold then 'low'
    else 'ok'
  end as stock_status,
  i.is_active,
  i.updated_at
from public.inventory_items i
left join public.inventory_categories c on c.id = i.category_id;

-- Cycle nutrition pre/post comparison (per student, latest per phase)
create or replace view public.v_cycle_nutrition_progress as
with phased as (
  select
    h.student_id,
    h.assessment_phase,
    h.bmi,
    h.nutritional_status,
    h.measurement_date,
    row_number() over (
      partition by h.student_id, h.assessment_phase
      order by h.measurement_date desc
    ) as rn
  from public.health_records h
)
select
  s.id as student_id,
  s.lrn,
  s.first_name,
  s.last_name,
  s.section_id,
  max(case when p.assessment_phase = 'pre_feeding'  then p.bmi end) as pre_bmi,
  max(case when p.assessment_phase = 'mid_feeding'  then p.bmi end) as mid_bmi,
  max(case when p.assessment_phase = 'post_feeding' then p.bmi end) as post_bmi,
  max(case when p.assessment_phase = 'pre_feeding'  then p.nutritional_status::text end) as pre_status,
  max(case when p.assessment_phase = 'mid_feeding'  then p.nutritional_status::text end) as mid_status,
  max(case when p.assessment_phase = 'post_feeding' then p.nutritional_status::text end) as post_status
from public.students s
left join phased p on p.student_id = s.id and p.rn = 1
group by s.id, s.lrn, s.first_name, s.last_name, s.section_id;

grant select on public.v_student_latest_health         to authenticated;
grant select on public.v_session_attendance_summary    to authenticated;
grant select on public.v_inventory_status              to authenticated;
grant select on public.v_cycle_nutrition_progress      to authenticated;
