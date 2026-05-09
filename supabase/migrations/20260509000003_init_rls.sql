-- =====================================================================
-- 03: Row Level Security
-- =====================================================================

-- Helper: read role from profiles for the current user.
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('school_head', 'coordinator'), false);
$$;

create or replace function public.is_school_head()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'school_head', false);
$$;

-- ---------------------------------------------------------------------
-- enable RLS on every domain table
-- ---------------------------------------------------------------------
alter table public.profiles                 enable row level security;
alter table public.school_years             enable row level security;
alter table public.grade_levels             enable row level security;
alter table public.sections                 enable row level security;
alter table public.students                 enable row level security;
alter table public.health_records           enable row level security;
alter table public.feeding_cycles           enable row level security;
alter table public.feeding_sessions         enable row level security;
alter table public.attendance_records       enable row level security;
alter table public.inventory_categories     enable row level security;
alter table public.inventory_items          enable row level security;
alter table public.stock_deliveries         enable row level security;
alter table public.stock_delivery_items     enable row level security;
alter table public.stock_movements          enable row level security;
alter table public.session_consumption      enable row level security;
alter table public.notifications            enable row level security;
alter table public.activity_logs            enable row level security;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create policy profiles_select_authenticated
  on public.profiles for select
  to authenticated
  using (true);

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_update_admin
  on public.profiles for update
  to authenticated
  using (public.is_school_head())
  with check (public.is_school_head());

create policy profiles_insert_admin
  on public.profiles for insert
  to authenticated
  with check (public.is_school_head());

create policy profiles_delete_admin
  on public.profiles for delete
  to authenticated
  using (public.is_school_head());

-- ---------------------------------------------------------------------
-- read-mostly reference tables: anyone authenticated can read
-- write restricted to admins (school_head + coordinator)
-- ---------------------------------------------------------------------

-- school_years
create policy school_years_select on public.school_years for select to authenticated using (true);
create policy school_years_write  on public.school_years for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- grade_levels
create policy grade_levels_select on public.grade_levels for select to authenticated using (true);
create policy grade_levels_write  on public.grade_levels for all    to authenticated
  using (public.is_school_head()) with check (public.is_school_head());

-- sections
create policy sections_select on public.sections for select to authenticated using (true);
create policy sections_write  on public.sections for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- students: all read; admins write; advisers can update their section
-- ---------------------------------------------------------------------
create policy students_select on public.students for select to authenticated using (true);

create policy students_insert_admin
  on public.students for insert
  to authenticated
  with check (public.is_admin());

create policy students_update_admin
  on public.students for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy students_update_adviser
  on public.students for update
  to authenticated
  using (
    exists (
      select 1 from public.sections sec
      where sec.id = students.section_id and sec.adviser_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.sections sec
      where sec.id = students.section_id and sec.adviser_id = auth.uid()
    )
  );

create policy students_delete_admin
  on public.students for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- health_records: all read; teachers can insert; admins/measurer can update
-- ---------------------------------------------------------------------
create policy health_records_select on public.health_records for select to authenticated using (true);

create policy health_records_insert
  on public.health_records for insert
  to authenticated
  with check (
    public.current_user_role() in ('school_head', 'coordinator', 'teacher')
  );

create policy health_records_update_owner_or_admin
  on public.health_records for update
  to authenticated
  using (measured_by = auth.uid() or public.is_admin())
  with check (measured_by = auth.uid() or public.is_admin());

create policy health_records_delete_admin
  on public.health_records for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- feeding cycles & sessions
-- ---------------------------------------------------------------------
create policy feeding_cycles_select on public.feeding_cycles for select to authenticated using (true);
create policy feeding_cycles_write  on public.feeding_cycles for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy feeding_sessions_select on public.feeding_sessions for select to authenticated using (true);
create policy feeding_sessions_write  on public.feeding_sessions for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- attendance: all read; any active staff can write
-- ---------------------------------------------------------------------
create policy attendance_select on public.attendance_records for select to authenticated using (true);

create policy attendance_insert
  on public.attendance_records for insert
  to authenticated
  with check (
    public.current_user_role() in ('school_head', 'coordinator', 'teacher')
  );

create policy attendance_update_owner_or_admin
  on public.attendance_records for update
  to authenticated
  using (logged_by = auth.uid() or public.is_admin())
  with check (logged_by = auth.uid() or public.is_admin());

create policy attendance_delete_admin
  on public.attendance_records for delete
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- inventory tables: all read; admins write
-- ---------------------------------------------------------------------
create policy inventory_categories_select on public.inventory_categories for select to authenticated using (true);
create policy inventory_categories_write  on public.inventory_categories for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy inventory_items_select on public.inventory_items for select to authenticated using (true);
create policy inventory_items_write  on public.inventory_items for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy stock_deliveries_select on public.stock_deliveries for select to authenticated using (true);
create policy stock_deliveries_write  on public.stock_deliveries for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy stock_delivery_items_select on public.stock_delivery_items for select to authenticated using (true);
create policy stock_delivery_items_write  on public.stock_delivery_items for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy stock_movements_select on public.stock_movements for select to authenticated using (true);
create policy stock_movements_write  on public.stock_movements for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy session_consumption_select on public.session_consumption for select to authenticated using (true);
create policy session_consumption_write  on public.session_consumption for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- notifications: each user reads own + broadcasts; system inserts via SECURITY DEFINER
-- ---------------------------------------------------------------------
create policy notifications_select_own
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid() or user_id is null);

create policy notifications_update_own
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy notifications_admin_all
  on public.notifications for all
  to authenticated
  using (public.is_school_head())
  with check (public.is_school_head());

-- ---------------------------------------------------------------------
-- activity_logs: school_head reads all; user reads own; insert is server-side
-- ---------------------------------------------------------------------
create policy activity_logs_select_own
  on public.activity_logs for select
  to authenticated
  using (user_id = auth.uid() or public.is_school_head());

create policy activity_logs_insert
  on public.activity_logs for insert
  to authenticated
  with check (user_id = auth.uid());
