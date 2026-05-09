-- =====================================================================
-- demo-seed.sql — RICH DEMO DATA for capstone defense / panel demo
-- =====================================================================
--
-- WHEN TO RUN
--   Run AFTER `npm run db:reset` (or first install) to populate the
--   database with realistic students, attendance, inventory movements,
--   and notifications so the dashboard and reports look populated.
--
-- HOW TO RUN
--   npm run demo:seed
--   (equivalent to:
--      cat supabase/demo-seed.sql | docker exec -i supabase_db_feeding-program \
--        psql -U postgres -d postgres
--   )
--
-- IDEMPOTENCY
--   Demo entities use deterministic markers so this file is *re-runnable*:
--     - Demo advisers: id starts with 'aaaa00…'
--     - Demo students: LRN starts with '8'
--     - Demo sections: id starts with '5ec7…'
--     - Demo sessions: notes contain '[DEMO]'
--     - Demo deliveries: supplier starts with 'DEMO '
--   On re-run, demo rows are deleted first and then re-inserted, so you
--   always get a known shape.
--
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Cleanup any prior demo data so re-runs produce a clean state.
--    Order matters because of FK cascades.
-- ---------------------------------------------------------------------

-- Notifications: drop anything from prior absence/expiry runs.
delete from public.notifications where type in ('consecutive_absence','expiring_stock','low_stock');

-- Sessions cascade to attendance + consumption. Consumption cascades through
-- triggers but stock_movements have no FK back to it.
delete from public.feeding_sessions where coalesce(notes,'') like '%[DEMO]%';

-- Stock movements created by demo deliveries / sessions. Identify by
-- their reference linking back to demo deliveries.
delete from public.stock_movements
where reference_type = 'delivery'
  and reference_id in (
    select id from public.stock_deliveries where supplier like 'DEMO %'
  );
delete from public.stock_movements
where reference_type = 'session'
  and reference_id not in (select id from public.feeding_sessions);  -- orphaned

-- Demo deliveries (cascades to stock_delivery_items)
delete from public.stock_deliveries where supplier like 'DEMO %';

-- Demo students (cascades to attendance_records and health_records)
delete from public.students where lrn like '8%';

-- Demo sections (no FK from anywhere except students/sessions which are gone)
delete from public.sections where id::text like '5ec7%';

-- Recompute current_stock from scratch by zeroing it; the apply_stock_movement
-- trigger will rebuild it as we re-insert deliveries below.
update public.inventory_items set current_stock = 0;

-- Demo advisers and their profiles. Profiles are FK-cascaded from auth.users.
delete from auth.users where id::text like 'aaaa00%';

-- ---------------------------------------------------------------------
-- 1. Demo adviser teachers (4 accounts)
--    handle_new_user trigger auto-creates a row in public.profiles.
--    Login: each@fumes.local / password123
-- ---------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, is_sso_user, is_anonymous,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaa0001-0000-0000-0000-000000000001',
   'authenticated', 'authenticated', 'adviser1@fumes.local',
   crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"full_name":"Maria Lopez","role":"teacher"}',
   now(), now(), false, false, '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'aaaa0002-0000-0000-0000-000000000002',
   'authenticated', 'authenticated', 'adviser2@fumes.local',
   crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"full_name":"Pedro Gonzales","role":"teacher"}',
   now(), now(), false, false, '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'aaaa0003-0000-0000-0000-000000000003',
   'authenticated', 'authenticated', 'adviser3@fumes.local',
   crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"full_name":"Juana Rivera","role":"teacher"}',
   now(), now(), false, false, '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'aaaa0004-0000-0000-0000-000000000004',
   'authenticated', 'authenticated', 'adviser4@fumes.local',
   crypt('password123', gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}',
   '{"full_name":"Carlos Bautista","role":"teacher"}',
   now(), now(), false, false, '', '', '', '');

insert into auth.identities (
  id, provider_id, user_id, identity_data, provider,
  created_at, updated_at, last_sign_in_at
)
select
  gen_random_uuid(), u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email in (
  'adviser1@fumes.local','adviser2@fumes.local',
  'adviser3@fumes.local','adviser4@fumes.local'
);

-- ---------------------------------------------------------------------
-- 2. Sections — one per grade level, advisers spread across them
-- ---------------------------------------------------------------------
insert into public.sections (id, name, grade_level_id, school_year_id, adviser_id)
select v.section_id::uuid, v.name, v.grade_level_id, sy.school_year_id, v.adviser_id::uuid
from (values
  ('5ec70000-0000-0000-0000-000000000001', 'Bulaklak',        0, 'aaaa0001-0000-0000-0000-000000000001'),
  ('5ec70000-0000-0000-0000-000000000002', 'Maagap',          1, 'aaaa0001-0000-0000-0000-000000000001'),
  ('5ec70000-0000-0000-0000-000000000003', 'Masipag',         2, 'aaaa0002-0000-0000-0000-000000000002'),
  ('5ec70000-0000-0000-0000-000000000004', 'Mapagmalasakit',  3, 'aaaa0002-0000-0000-0000-000000000002'),
  ('5ec70000-0000-0000-0000-000000000005', 'Mabini',          4, 'aaaa0003-0000-0000-0000-000000000003'),
  ('5ec70000-0000-0000-0000-000000000006', 'Rizal',           5, 'aaaa0004-0000-0000-0000-000000000004'),
  ('5ec70000-0000-0000-0000-000000000007', 'Bonifacio',       6, '33333333-3333-3333-3333-333333333333')
) as v(section_id, name, grade_level_id, adviser_id)
cross join (select id as school_year_id from public.school_years where is_current limit 1) sy;

-- ---------------------------------------------------------------------
-- 3. Students — 28 beneficiaries across all sections, mixed sex + 4Ps
-- ---------------------------------------------------------------------
-- LRN = '8' + 11-digit zero-padded sequence.
-- Birthdates engineered so every student lands in their grade's age band.
-- ---------------------------------------------------------------------
with students_to_seed (lrn, first_name, last_name, sex, birthdate, section_label, is_4ps) as (
  values
  -- Kindergarten (Bulaklak)
  ('800000000001', 'Aaron',  'Garcia',     'male',   '2020-04-15', 'Bulaklak',       true),
  ('800000000002', 'Bea',    'Reyes',      'female', '2020-09-22', 'Bulaklak',       false),
  ('800000000003', 'Caleb',  'Cruz',       'male',   '2020-06-03', 'Bulaklak',       true),

  -- Grade 1 (Maagap)
  ('800000000004', 'Diana',  'Santos',     'female', '2019-03-11', 'Maagap',         true),
  ('800000000005', 'Elias',  'Torres',     'male',   '2019-08-30', 'Maagap',         false),
  ('800000000006', 'Faye',   'Mendoza',    'female', '2019-12-05', 'Maagap',         true),

  -- Grade 2 (Masipag)
  ('800000000007', 'Gabriel','Ramos',      'male',   '2018-02-19', 'Masipag',        false),
  ('800000000008', 'Hannah', 'Aquino',     'female', '2018-05-08', 'Masipag',        true),
  ('800000000009', 'Ian',    'Bautista',   'male',   '2018-10-14', 'Masipag',        false),
  ('800000000010', 'Jamie',  'Castillo',   'female', '2018-07-21', 'Masipag',        true),

  -- Grade 3 (Mapagmalasakit)
  ('800000000011', 'Kian',   'Domingo',    'male',   '2017-04-02', 'Mapagmalasakit', true),
  ('800000000012', 'Liza',   'Espino',     'female', '2017-09-16', 'Mapagmalasakit', false),
  ('800000000013', 'Marco',  'Flores',     'male',   '2017-01-25', 'Mapagmalasakit', true),
  ('800000000014', 'Nina',   'Gonzaga',    'female', '2017-11-09', 'Mapagmalasakit', false),

  -- Grade 4 (Mabini)
  ('800000000015', 'Oliver', 'Hernandez',  'male',   '2016-03-13', 'Mabini',         true),
  ('800000000016', 'Pia',    'Ignacio',    'female', '2016-06-29', 'Mabini',         false),
  ('800000000017', 'Quincy', 'Jimenez',    'male',   '2016-10-04', 'Mabini',         true),
  ('800000000018', 'Rhea',   'Lacson',     'female', '2016-12-12', 'Mabini',         true),

  -- Grade 5 (Rizal)
  ('800000000019', 'Samuel', 'Manalo',     'male',   '2015-05-07', 'Rizal',          false),
  ('800000000020', 'Tara',   'Navarro',    'female', '2015-08-23', 'Rizal',          true),
  ('800000000021', 'Uriel',  'Orozco',     'male',   '2015-01-30', 'Rizal',          true),
  ('800000000022', 'Vera',   'Pascual',    'female', '2015-11-17', 'Rizal',          false),

  -- Grade 6 (Bonifacio)
  ('800000000023', 'Wendell','Quirino',    'male',   '2014-02-06', 'Bonifacio',      true),
  ('800000000024', 'Ximena', 'Reyes',      'female', '2014-07-19', 'Bonifacio',      false),
  ('800000000025', 'Yael',   'Sandoval',   'male',   '2014-04-28', 'Bonifacio',      true),
  ('800000000026', 'Zara',   'Tan',        'female', '2014-10-11', 'Bonifacio',      true),
  ('800000000027', 'Adrian', 'Ubias',      'male',   '2014-08-03', 'Bonifacio',      false),
  ('800000000028', 'Bianca', 'Villanueva', 'female', '2014-06-15', 'Bonifacio',      true)
)
insert into public.students (
  lrn, first_name, last_name, sex, birthdate, section_id,
  is_4ps_beneficiary, qr_code, status, enrolled_at,
  guardian_name, guardian_contact, address
)
select
  s.lrn, s.first_name, s.last_name, s.sex::sex_t, s.birthdate::date,
  sec.id, s.is_4ps, '', 'active', current_date - 90,
  s.last_name || ' Family',
  '+63917' || lpad((row_number() over ())::text, 7, '0'),
  'Brgy. San Pedro, Puerto Princesa City'
from students_to_seed s
join public.sections sec on sec.name = s.section_label;

-- ---------------------------------------------------------------------
-- 4. Health records — pre / mid / post per student.
--    BMI engineered to land in all five status buckets so charts/reports
--    have a varied cohort. We *omit* age_in_months + nutritional_status
--    from the INSERT so the BEFORE-INSERT trigger derives them from
--    height/weight/age (the trigger only fills nutritional_status when
--    NULL, so leaving it unspecified is the trick).
-- ---------------------------------------------------------------------
-- Bucket cycle by LRN % 5: 0=severely_wasted, 1=wasted, 2=normal,
-- 3=overweight, 4=obese.
-- ---------------------------------------------------------------------

-- Pre-feeding (baseline) — ~75 days ago
with base as (
  select
    st.id as student_id,
    100 + (extract(year from age(st.birthdate))::int * 6) as height_cm,
    case (substring(st.lrn from 9)::int % 5)
      when 0 then 11.8::numeric  -- severely_wasted
      when 1 then 13.0           -- wasted
      when 2 then 16.0           -- normal
      when 3 then 19.5           -- overweight
      else        22.5           -- obese
    end as target_bmi
  from public.students st
  where st.lrn like '8%'
)
insert into public.health_records (
  student_id, measurement_date, height_cm, weight_kg, assessment_phase, age_in_months
)
select
  student_id,
  current_date - 75,
  height_cm,
  round((target_bmi * (height_cm / 100.0)^2)::numeric, 2),
  'pre_feeding',
  0  -- trigger overwrites
from base;

-- Mid-feeding — ~30 days ago. Slight improvement for under-nourished.
with base as (
  select
    st.id as student_id,
    101 + (extract(year from age(st.birthdate))::int * 6) as height_cm,
    case (substring(st.lrn from 9)::int % 5)
      when 0 then 12.6::numeric  -- still severely_wasted but improving
      when 1 then 13.9           -- wasted, climbing
      when 2 then 16.4           -- normal
      when 3 then 19.0           -- overweight, easing
      else        21.5           -- obese, easing
    end as target_bmi
  from public.students st
  where st.lrn like '8%'
    and (substring(st.lrn from 9)::int % 7) < 5
)
insert into public.health_records (
  student_id, measurement_date, height_cm, weight_kg, assessment_phase, age_in_months
)
select
  student_id,
  current_date - 30,
  height_cm,
  round((target_bmi * (height_cm / 100.0)^2)::numeric, 2),
  'mid_feeding',
  0
from base;

-- Post-feeding (endline) — ~5 days ago. Cohort improvement.
with base as (
  select
    st.id as student_id,
    102 + (extract(year from age(st.birthdate))::int * 6) as height_cm,
    case (substring(st.lrn from 9)::int % 5)
      when 0 then 13.6::numeric  -- severely_wasted → wasted
      when 1 then 15.0           -- wasted → normal
      when 2 then 16.8           -- normal → normal
      when 3 then 18.4           -- overweight → normal (in some cases)
      else        20.0           -- obese → overweight
    end as target_bmi
  from public.students st
  where st.lrn like '8%'
    and (substring(st.lrn from 9)::int % 3) = 0
)
insert into public.health_records (
  student_id, measurement_date, height_cm, weight_kg, assessment_phase, age_in_months
)
select
  student_id,
  current_date - 5,
  height_cm,
  round((target_bmi * (height_cm / 100.0)^2)::numeric, 2),
  'post_feeding',
  0
from base;

-- ---------------------------------------------------------------------
-- 5. Feeding sessions — 30 weekday sessions of varying meal types
-- ---------------------------------------------------------------------
insert into public.feeding_sessions (cycle_id, session_date, meal_type, menu, notes)
select
  cy.id,
  d,
  case (extract(dow from d)::int % 3)
    when 0 then 'snack'::meal_type
    when 1 then 'lunch'::meal_type
    else 'snack'::meal_type
  end,
  case (extract(dow from d)::int % 5)
    when 0 then 'Arroz caldo with malunggay'
    when 1 then 'Sopas with carrots and chicken'
    when 2 then 'Lugaw with eggs'
    when 3 then 'Champorado with milk'
    else 'Pandesal with milk'
  end,
  '[DEMO] auto-generated session'
from generate_series(current_date - 45, current_date, '1 day'::interval) g(d)
cross join (select id from public.feeding_cycles where status = 'active' limit 1) cy
where extract(dow from d) between 1 and 5  -- Mon-Fri
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 6. Attendance records — ~85% baseline, with one cohort that has missed
--    the last 4 sessions (drives the consecutive_absence notification).
-- ---------------------------------------------------------------------
insert into public.attendance_records (
  session_id, student_id, logged_at, sync_source
)
select
  fs.id,
  st.id,
  fs.session_date::timestamptz + interval '7 hours' + (random() * interval '90 minutes'),
  case when (abs(hashtext(st.id::text || fs.id::text)) % 10) < 8
       then 'online'::attendance_source
       else 'offline_synced'::attendance_source
  end
from public.feeding_sessions fs
cross join public.students st
where fs.notes like '%[DEMO]%'
  and st.lrn like '8%'
  and (
    case
      -- The "absent cohort" — last 4 LRNs missing the last 5 sessions
      when st.lrn in ('800000000025','800000000026','800000000027','800000000028')
           and fs.session_date >= current_date - 7
        then false
      -- Everyone else: 85% attendance rate, deterministic from hash
      else (abs(hashtext(st.id::text || fs.id::text)) % 100) < 85
    end
  );

-- ---------------------------------------------------------------------
-- 7. Stock deliveries — three batches with varied expiry windows
-- ---------------------------------------------------------------------
-- Delivery A (60 days ago): big DepEd allocation
with del_a as (
  insert into public.stock_deliveries (delivery_date, supplier, reference_number, notes)
  values (current_date - 60, 'DEMO DepEd Region IV-B', 'DEMO-DR-A001',
          'First quarter SBFP allocation')
  returning id
)
insert into public.stock_delivery_items (delivery_id, item_id, quantity, expiry_date, unit_cost)
select del_a.id, ii.id, q, exp::date, c
from del_a, (values
  ('Rice (regular)',    100, current_date + 90, 50.0),
  ('Powdered Milk',      8,  current_date + 60, 320.0),
  ('Eggs',              180, current_date + 7,  9.0),     -- expiring soon!
  ('Iodized Salt',       5,  current_date + 365, 35.0),
  ('Cooking Oil',        12, current_date + 240, 105.0)
) v(name, q, exp, c)
join public.inventory_items ii on ii.name = v.name;

-- Delivery B (25 days ago): mid-cycle restock
with del_b as (
  insert into public.stock_deliveries (delivery_date, supplier, reference_number, notes)
  values (current_date - 25, 'DEMO Local Cooperative', 'DEMO-DR-B017',
          'Mid-cycle vegetable + protein restock')
  returning id
)
insert into public.stock_delivery_items (delivery_id, item_id, quantity, expiry_date, unit_cost)
select del_b.id, ii.id, q, exp::date, c
from del_b, (values
  ('Squash',           15, current_date + 20, 45.0),
  ('Malunggay',         3, current_date + 5,  60.0),     -- expiring soon!
  ('Galunggong',       10, current_date + 14, 240.0),
  ('Mongo (Mung beans)', 6, current_date + 180, 150.0),
  ('Banana (Lakatan)', 60, current_date + 4,  6.0)        -- expiring soon!
) v(name, q, exp, c)
join public.inventory_items ii on ii.name = v.name;

-- Delivery C (3 days ago): bakery + beverages
with del_c as (
  insert into public.stock_deliveries (delivery_date, supplier, reference_number, notes)
  values (current_date - 3, 'DEMO Sariling Tinapay', 'DEMO-DR-C033',
          'Weekly bakery + beverage delivery')
  returning id
)
insert into public.stock_delivery_items (delivery_id, item_id, quantity, expiry_date, unit_cost)
select del_c.id, ii.id, q, exp::date, c
from del_c, (values
  ('Pandesal',          150, current_date + 6,  3.0),
  ('Fortified Juice',    80, current_date + 30, 14.0),
  ('Fresh Milk',         18, current_date + 8,  85.0)
) v(name, q, exp, c)
join public.inventory_items ii on ii.name = v.name;

-- ---------------------------------------------------------------------
-- 8. Session consumption — link a few items to most demo sessions.
--    Triggers will create stock_movements (consumption -qty) and update
--    inventory_items.current_stock; some items will dip below threshold
--    and fire the low-stock notification.
-- ---------------------------------------------------------------------
-- Rice consumption: 1.5 kg per session
insert into public.session_consumption (session_id, item_id, quantity_used)
select fs.id,
       (select id from public.inventory_items where name = 'Rice (regular)'),
       1.5
from public.feeding_sessions fs
where fs.notes like '%[DEMO]%'
  and fs.session_date < current_date  -- yesterday or earlier
  and (extract(dow from fs.session_date)::int % 2) = 0;

-- Milk on Fridays
insert into public.session_consumption (session_id, item_id, quantity_used)
select fs.id,
       (select id from public.inventory_items where name = 'Powdered Milk'),
       0.3
from public.feeding_sessions fs
where fs.notes like '%[DEMO]%'
  and extract(dow from fs.session_date)::int = 5
  and fs.session_date < current_date;

-- Eggs on Mondays + Wednesdays
insert into public.session_consumption (session_id, item_id, quantity_used)
select fs.id,
       (select id from public.inventory_items where name = 'Eggs'),
       12
from public.feeding_sessions fs
where fs.notes like '%[DEMO]%'
  and extract(dow from fs.session_date)::int in (1, 3)
  and fs.session_date < current_date;

-- Pandesal in the last week
insert into public.session_consumption (session_id, item_id, quantity_used)
select fs.id,
       (select id from public.inventory_items where name = 'Pandesal'),
       28
from public.feeding_sessions fs
where fs.notes like '%[DEMO]%'
  and fs.session_date >= current_date - 7
  and fs.session_date < current_date;

-- ---------------------------------------------------------------------
-- 9. Generate notifications by running the daily checks NOW.
--    Idempotent — if these were already run today they skip.
-- ---------------------------------------------------------------------
select public.run_absence_check(p_threshold => 3);
select public.run_expiry_check(p_days => 7);

-- Also: throw a manual broadcast to demonstrate the broadcast path.
insert into public.notifications (user_id, type, title, message, severity)
values
  (null, 'broadcast',
   'Welcome to the FUMES feeding program demo',
   'This dataset was loaded by demo-seed.sql. All numbers are illustrative — DO NOT use in production.',
   'info');

commit;

-- ---------------------------------------------------------------------
-- Quick sanity checks (run separately to verify):
--
--   select count(*) as students from public.students where lrn like '8%';
--   select assessment_phase, count(*)
--     from public.health_records group by assessment_phase order by 1;
--   select count(*) as sessions from public.feeding_sessions
--     where notes like '%[DEMO]%';
--   select count(*) as attendance from public.attendance_records;
--   select name, current_stock, minimum_threshold,
--     case when current_stock <= 0 then 'OUT'
--          when current_stock <= minimum_threshold then 'LOW'
--          else 'OK' end as status
--   from public.inventory_items
--   where current_stock < minimum_threshold * 1.5
--   order by current_stock;
--   select type, severity, count(*) from public.notifications
--     group by type, severity order by 1, 2;
--
-- ---------------------------------------------------------------------
