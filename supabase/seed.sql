-- =====================================================================
-- Seed data for local development.
-- Loaded on `supabase db reset` (after migrations).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Grade levels (Kinder + Grades 1-6)
-- ---------------------------------------------------------------------
insert into public.grade_levels (id, name, order_index) values
  (0, 'Kindergarten', 0),
  (1, 'Grade 1', 1),
  (2, 'Grade 2', 2),
  (3, 'Grade 3', 3),
  (4, 'Grade 4', 4),
  (5, 'Grade 5', 5),
  (6, 'Grade 6', 6)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Current school year
-- ---------------------------------------------------------------------
insert into public.school_years (name, start_date, end_date, is_current)
values ('2025-2026', '2025-08-01', '2026-06-30', true)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------
-- Inventory categories + a starter catalog
-- ---------------------------------------------------------------------
insert into public.inventory_categories (name, description) values
  ('Grain',     'Rice, oats, cereal, etc.'),
  ('Dairy',     'Milk, cheese, yogurt'),
  ('Protein',   'Eggs, meat, beans, fish'),
  ('Vegetable', 'Fresh and frozen vegetables'),
  ('Fruit',     'Fresh fruits'),
  ('Beverage',  'Juice, fortified drinks'),
  ('Bakery',    'Bread, pandesal, biscuits')
on conflict (name) do nothing;

insert into public.inventory_items (name, category_id, unit, current_stock, minimum_threshold)
select v.name,
       (select id from public.inventory_categories where name = v.cat),
       v.unit, v.stock, v.threshold
from (values
  ('Rice (regular)',   'Grain',    'kg',     0, 25),
  ('Iodized Salt',     'Grain',    'kg',     0,  2),
  ('Cooking Oil',      'Grain',    'liters', 0,  5),
  ('Fresh Milk',       'Dairy',    'liters', 0, 10),
  ('Powdered Milk',    'Dairy',    'kg',     0,  5),
  ('Eggs',             'Protein',  'pcs',    0, 60),
  ('Mongo (Mung beans)','Protein', 'kg',     0,  3),
  ('Galunggong',       'Protein',  'kg',     0,  3),
  ('Squash',           'Vegetable','kg',     0,  3),
  ('Malunggay',        'Vegetable','kg',     0,  2),
  ('Banana (Lakatan)', 'Fruit',    'pcs',    0, 30),
  ('Pandesal',         'Bakery',   'pcs',    0, 60),
  ('Fortified Juice',  'Beverage', 'pcs',    0, 30)
) as v(name, cat, unit, stock, threshold)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------
-- A demo feeding cycle (120-day SBFP) for the current school year
-- ---------------------------------------------------------------------
insert into public.feeding_cycles (name, school_year_id, start_date, end_date, target_days, status)
select 'SBFP 2025-2026',
       sy.id,
       '2025-09-01',
       '2026-02-28',
       120,
       'active'
from public.school_years sy
where sy.is_current
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Demo auth users (LOCAL DEV ONLY).
-- The handle_new_user() trigger auto-creates matching public.profiles rows.
-- All accounts share the password: "password123"
-- ---------------------------------------------------------------------
-- GoTrue cannot scan NULL into the *_token columns; explicitly set ''
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, is_sso_user, is_anonymous,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-1111-1111-111111111111',
    'authenticated', 'authenticated',
    'head@fumes.local', crypt('password123', gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('full_name', 'Maria Santos', 'role', 'school_head'),
    now(), now(), false, false,
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-2222-2222-222222222222',
    'authenticated', 'authenticated',
    'coord@fumes.local', crypt('password123', gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('full_name', 'Juan Dela Cruz', 'role', 'coordinator'),
    now(), now(), false, false,
    '', '', '', ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-3333-3333-333333333333',
    'authenticated', 'authenticated',
    'teacher@fumes.local', crypt('password123', gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('full_name', 'Ana Reyes', 'role', 'teacher'),
    now(), now(), false, false,
    '', '', '', ''
  )
on conflict (id) do nothing;

-- Identities row is required by GoTrue for password sign-in
insert into auth.identities (
  id, provider_id, user_id, identity_data, provider, created_at, updated_at, last_sign_in_at
)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email in ('head@fumes.local', 'coord@fumes.local', 'teacher@fumes.local')
on conflict do nothing;
