-- =====================================================================
-- 02: Functions and triggers
-- =====================================================================

-- ---------------------------------------------------------------------
-- generic: keep updated_at fresh
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger students_set_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

create trigger inventory_items_set_updated_at
  before update on public.inventory_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- auth: auto-create profile on auth.users insert
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_full_name text;
begin
  v_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));
  v_role := coalesce(
    (new.raw_user_meta_data->>'role')::public.user_role,
    'teacher'
  );

  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, v_full_name, v_role)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- helper: classify nutritional status (simplified DepEd/WHO-aligned)
--   age_months: child's age in months
--   sex:        'male' | 'female'
--   bmi:        body mass index
--
-- This is a pragmatic classifier intended for the capstone. For full
-- DepEd compliance, replace with WHO LMS-based z-score lookups.
-- ---------------------------------------------------------------------
create or replace function public.classify_nutritional_status(
  age_months integer,
  sex public.sex_t,
  bmi numeric
)
returns public.nutritional_status
language plpgsql
immutable
as $$
declare
  -- Approximate BMI cutoffs for school-age (5-12 yrs).
  -- Tuned to match DepEd "Wasted/Severely Wasted/Normal/Overweight/Obese"
  -- bands at the median of school age.
  sev_cut numeric;
  was_cut numeric;
  ovw_cut numeric;
  obe_cut numeric;
begin
  if sex = 'male' then
    sev_cut := 12.5;
    was_cut := 13.5;
    ovw_cut := 18.5;
    obe_cut := 21.0;
  else
    sev_cut := 12.3;
    was_cut := 13.2;
    ovw_cut := 18.7;
    obe_cut := 21.5;
  end if;

  -- adolescents (>12 yrs): shift cutoffs up slightly
  if age_months >= 144 then
    sev_cut := sev_cut + 1.5;
    was_cut := was_cut + 1.5;
    ovw_cut := ovw_cut + 2.5;
    obe_cut := obe_cut + 3.5;
  end if;

  if bmi is null then
    return 'normal';
  elsif bmi < sev_cut then
    return 'severely_wasted';
  elsif bmi < was_cut then
    return 'wasted';
  elsif bmi < ovw_cut then
    return 'normal';
  elsif bmi < obe_cut then
    return 'overweight';
  else
    return 'obese';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- helper: compute age in months between two dates
-- ---------------------------------------------------------------------
create or replace function public.age_in_months(birthdate date, on_date date default current_date)
returns integer
language sql
immutable
as $$
  select greatest(0, (extract(year from age(on_date, birthdate))::int * 12)
                   + extract(month from age(on_date, birthdate))::int);
$$;

-- ---------------------------------------------------------------------
-- health records: auto-fill age_in_months and nutritional_status
-- ---------------------------------------------------------------------
create or replace function public.fill_health_record_defaults()
returns trigger
language plpgsql
as $$
declare
  v_birth date;
  v_sex public.sex_t;
  v_bmi numeric;
begin
  select s.birthdate, s.sex into v_birth, v_sex
  from public.students s
  where s.id = new.student_id;

  new.age_in_months := public.age_in_months(v_birth, new.measurement_date);

  -- compute BMI before classification (the generated column is set after,
  -- so derive it manually here)
  if new.height_cm is not null and new.height_cm > 0 then
    v_bmi := round((new.weight_kg / ((new.height_cm/100) * (new.height_cm/100)))::numeric, 2);
  end if;

  if new.nutritional_status is null then
    new.nutritional_status := public.classify_nutritional_status(
      new.age_in_months, v_sex, v_bmi
    );
  end if;

  return new;
end;
$$;

create trigger health_records_fill_defaults
  before insert on public.health_records
  for each row execute function public.fill_health_record_defaults();

-- ---------------------------------------------------------------------
-- inventory: stock_movements automatically adjust inventory_items.current_stock
-- ---------------------------------------------------------------------
create or replace function public.apply_stock_movement()
returns trigger
language plpgsql
as $$
begin
  update public.inventory_items
  set current_stock = current_stock + new.quantity,
      updated_at = now()
  where id = new.item_id;
  return new;
end;
$$;

create trigger stock_movements_apply
  after insert on public.stock_movements
  for each row execute function public.apply_stock_movement();

-- ---------------------------------------------------------------------
-- inventory: low-stock notification trigger
-- ---------------------------------------------------------------------
create or replace function public.notify_low_stock()
returns trigger
language plpgsql
as $$
begin
  if new.current_stock <= new.minimum_threshold
     and (old.current_stock is null or old.current_stock > new.minimum_threshold) then
    insert into public.notifications
      (user_id, type, title, message, reference_type, reference_id, severity)
    select p.id, 'low_stock',
           'Low stock: ' || new.name,
           new.name || ' is at ' || new.current_stock || ' ' || new.unit
             || ' (threshold ' || new.minimum_threshold || ').',
           'inventory_item', new.id, 'warning'
    from public.profiles p
    where p.role in ('school_head', 'coordinator') and p.is_active;
  end if;
  return new;
end;
$$;

create trigger inventory_items_low_stock
  after update of current_stock on public.inventory_items
  for each row execute function public.notify_low_stock();

-- ---------------------------------------------------------------------
-- feeding: auto-create stock_movements from session_consumption
-- ---------------------------------------------------------------------
create or replace function public.apply_session_consumption()
returns trigger
language plpgsql
as $$
begin
  insert into public.stock_movements
    (item_id, movement_type, quantity, reference_type, reference_id, notes)
  values
    (new.item_id, 'consumption', -new.quantity_used,
     'session', new.session_id,
     'Consumption recorded for feeding session');
  return new;
end;
$$;

create trigger session_consumption_apply
  after insert on public.session_consumption
  for each row execute function public.apply_session_consumption();

-- ---------------------------------------------------------------------
-- feeding: auto-create stock_movements from stock_delivery_items
-- ---------------------------------------------------------------------
create or replace function public.apply_delivery_item()
returns trigger
language plpgsql
as $$
begin
  insert into public.stock_movements
    (item_id, movement_type, quantity, reference_type, reference_id, notes)
  values
    (new.item_id, 'stock_in', new.quantity,
     'delivery', new.delivery_id,
     'Stock-in from delivery');
  return new;
end;
$$;

create trigger stock_delivery_items_apply
  after insert on public.stock_delivery_items
  for each row execute function public.apply_delivery_item();

-- ---------------------------------------------------------------------
-- consecutive absences: a student missing N consecutive cycle days
-- Returns one row per (student, run_length) for runs >= threshold.
-- ---------------------------------------------------------------------
create or replace function public.detect_consecutive_absences(
  p_cycle_id uuid,
  p_threshold integer default 3,
  p_as_of date default current_date
)
returns table (
  student_id uuid,
  consecutive_missed integer,
  last_attended date
)
language sql
stable
as $$
  with cycle_days as (
    select session_date::date as d
    from public.feeding_sessions
    where cycle_id = p_cycle_id
      and session_date <= p_as_of
    group by session_date
    order by session_date
  ),
  enrolled as (
    select s.id as student_id
    from public.students s
    where s.status = 'active'
  ),
  matrix as (
    select e.student_id, c.d,
           exists (
             select 1 from public.attendance_records ar
             join public.feeding_sessions fs on fs.id = ar.session_id
             where ar.student_id = e.student_id
               and fs.session_date = c.d
               and fs.cycle_id = p_cycle_id
           ) as attended
    from enrolled e cross join cycle_days c
  ),
  runs as (
    select student_id, d, attended,
           sum(case when attended then 1 else 0 end)
             over (partition by student_id order by d
                   rows between unbounded preceding and current row) as grp
    from matrix
  ),
  tail as (
    select student_id,
           count(*) filter (where not attended) as miss_count,
           max(case when attended then d end) as last_attended
    from runs
    where grp = (select max(grp) from runs r2 where r2.student_id = runs.student_id)
    group by student_id
  )
  select student_id, miss_count::int, last_attended
  from tail
  where miss_count >= p_threshold;
$$;
