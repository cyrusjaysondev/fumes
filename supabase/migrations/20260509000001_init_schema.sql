-- =====================================================================
-- Francisco Ubay Memorial Elementary School
-- Web-Based Feeding Program Monitoring System
-- 01: Schema (extensions, types, tables, indexes)
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------
create type public.user_role as enum ('school_head', 'coordinator', 'teacher');
create type public.sex_t as enum ('male', 'female');
create type public.student_status as enum ('active', 'graduated', 'transferred', 'dropped');
create type public.nutritional_status as enum (
  'severely_wasted', 'wasted', 'normal', 'overweight', 'obese'
);
create type public.assessment_phase as enum ('pre_feeding', 'mid_feeding', 'post_feeding');
create type public.meal_type as enum ('breakfast', 'lunch', 'snack');
create type public.cycle_status as enum ('planned', 'active', 'completed', 'cancelled');
create type public.attendance_source as enum ('online', 'offline_synced');
create type public.movement_type as enum ('stock_in', 'consumption', 'adjustment', 'waste', 'expired');
create type public.notification_severity as enum ('info', 'warning', 'critical');

-- ---------------------------------------------------------------------
-- profiles: extends auth.users with role and metadata
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email citext unique not null,
  role public.user_role not null default 'teacher',
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles(role);

-- ---------------------------------------------------------------------
-- school_years
-- ---------------------------------------------------------------------
create table public.school_years (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,           -- e.g. "2025-2026"
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);

create unique index school_years_one_current_idx
  on public.school_years(is_current) where is_current;

-- ---------------------------------------------------------------------
-- grade_levels (lookup)
-- ---------------------------------------------------------------------
create table public.grade_levels (
  id smallint primary key,
  name text not null unique,
  order_index smallint not null
);

-- ---------------------------------------------------------------------
-- sections
-- ---------------------------------------------------------------------
create table public.sections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  grade_level_id smallint not null references public.grade_levels(id),
  school_year_id uuid not null references public.school_years(id) on delete cascade,
  adviser_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (school_year_id, grade_level_id, name)
);

create index sections_adviser_idx on public.sections(adviser_id);
create index sections_school_year_idx on public.sections(school_year_id);

-- ---------------------------------------------------------------------
-- students (beneficiaries)
-- ---------------------------------------------------------------------
create table public.students (
  id uuid primary key default gen_random_uuid(),
  lrn text not null unique,                    -- 12-digit Learner Reference Number
  first_name text not null,
  middle_name text,
  last_name text not null,
  suffix text,
  birthdate date not null,
  sex public.sex_t not null,
  section_id uuid references public.sections(id) on delete set null,
  guardian_name text,
  guardian_contact text,
  address text,
  is_4ps_beneficiary boolean not null default false,
  qr_code text not null unique,                -- payload encoded into the QR
  status public.student_status not null default 'active',
  enrolled_at date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(lrn) = 12),
  check (birthdate <= current_date)
);

create index students_section_idx on public.students(section_id);
create index students_status_idx on public.students(status);
create index students_full_name_idx on public.students(last_name, first_name);

-- ---------------------------------------------------------------------
-- health_records
-- ---------------------------------------------------------------------
create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  measurement_date date not null default current_date,
  height_cm numeric(5,2) not null,
  weight_kg numeric(5,2) not null,
  bmi numeric(5,2) generated always as (
    case when height_cm > 0
      then round((weight_kg / ((height_cm/100) * (height_cm/100)))::numeric, 2)
      else null end
  ) stored,
  age_in_months integer not null,
  nutritional_status public.nutritional_status not null,
  assessment_phase public.assessment_phase not null default 'pre_feeding',
  measured_by uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  check (height_cm > 0 and height_cm < 250),
  check (weight_kg > 0 and weight_kg < 200)
);

create index health_records_student_date_idx
  on public.health_records(student_id, measurement_date desc);
create index health_records_phase_idx on public.health_records(assessment_phase);

-- ---------------------------------------------------------------------
-- feeding_cycles
-- ---------------------------------------------------------------------
create table public.feeding_cycles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  school_year_id uuid not null references public.school_years(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  target_days integer not null default 120,
  status public.cycle_status not null default 'planned',
  created_at timestamptz not null default now(),
  check (end_date > start_date),
  check (target_days > 0)
);

create index feeding_cycles_school_year_idx on public.feeding_cycles(school_year_id);
create index feeding_cycles_status_idx on public.feeding_cycles(status);

-- ---------------------------------------------------------------------
-- feeding_sessions: a specific meal served on a given day in a cycle
-- ---------------------------------------------------------------------
create table public.feeding_sessions (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.feeding_cycles(id) on delete cascade,
  session_date date not null,
  meal_type public.meal_type not null default 'snack',
  menu text not null,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (cycle_id, session_date, meal_type)
);

create index feeding_sessions_date_idx on public.feeding_sessions(session_date desc);
create index feeding_sessions_cycle_idx on public.feeding_sessions(cycle_id);

-- ---------------------------------------------------------------------
-- attendance_records: a student received a meal at a session
-- ---------------------------------------------------------------------
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.feeding_sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  logged_at timestamptz not null default now(),
  logged_by uuid references public.profiles(id) on delete set null,
  sync_source public.attendance_source not null default 'online',
  client_logged_id text,
  created_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create index attendance_session_idx on public.attendance_records(session_id);
create index attendance_student_idx on public.attendance_records(student_id);
create index attendance_logged_at_idx on public.attendance_records(logged_at desc);

-- ---------------------------------------------------------------------
-- inventory: categories, items, deliveries, movements, consumption
-- ---------------------------------------------------------------------
create table public.inventory_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category_id uuid references public.inventory_categories(id) on delete set null,
  unit text not null,                          -- kg, pcs, liter, etc.
  current_stock numeric(12,2) not null default 0,
  minimum_threshold numeric(12,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_stock >= 0),
  check (minimum_threshold >= 0)
);

create index inventory_items_category_idx on public.inventory_items(category_id);
create index inventory_items_active_idx on public.inventory_items(is_active);

create table public.stock_deliveries (
  id uuid primary key default gen_random_uuid(),
  delivery_date date not null default current_date,
  supplier text,
  reference_number text,
  notes text,
  received_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index stock_deliveries_date_idx on public.stock_deliveries(delivery_date desc);

create table public.stock_delivery_items (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.stock_deliveries(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  quantity numeric(12,2) not null,
  expiry_date date,
  unit_cost numeric(12,2),
  check (quantity > 0)
);

create index stock_delivery_items_delivery_idx on public.stock_delivery_items(delivery_id);
create index stock_delivery_items_item_idx on public.stock_delivery_items(item_id);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  movement_type public.movement_type not null,
  quantity numeric(12,2) not null,             -- signed; +stock_in / -consumption
  reference_type text,                         -- 'delivery' | 'session' | 'adjustment'
  reference_id uuid,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index stock_movements_item_idx on public.stock_movements(item_id);
create index stock_movements_created_at_idx on public.stock_movements(created_at desc);

create table public.session_consumption (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.feeding_sessions(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  quantity_used numeric(12,2) not null,
  created_at timestamptz not null default now(),
  unique (session_id, item_id),
  check (quantity_used > 0)
);

create index session_consumption_session_idx on public.session_consumption(session_id);
create index session_consumption_item_idx on public.session_consumption(item_id);

-- ---------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,  -- null = broadcast
  type text not null,                          -- 'low_stock' | 'consecutive_absence' | ...
  title text not null,
  message text not null,
  reference_type text,
  reference_id uuid,
  severity public.notification_severity not null default 'info',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_unread_idx
  on public.notifications(user_id, is_read, created_at desc);
create index notifications_type_idx on public.notifications(type);

-- ---------------------------------------------------------------------
-- activity_logs (audit trail)
-- ---------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  changes jsonb,
  created_at timestamptz not null default now()
);

create index activity_logs_user_idx on public.activity_logs(user_id, created_at desc);
create index activity_logs_entity_idx on public.activity_logs(entity_type, entity_id);
