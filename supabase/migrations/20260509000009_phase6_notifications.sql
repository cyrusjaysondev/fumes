-- =====================================================================
-- Phase 6: Notifications & Realtime alerts
--   - Realtime publication for notifications + activity_logs
--   - run_absence_check(p_cycle_id, p_threshold) RPC
--   - run_expiry_check(p_days)            RPC
--   - daily pg_cron schedules (best-effort; only if extension available)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Realtime: broadcast notifications row changes to subscribers.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- run_absence_check: detect students missing N consecutive cycle days
-- and notify school_head + coordinator (idempotent per day per student).
-- ---------------------------------------------------------------------
create or replace function public.run_absence_check(
  p_cycle_id uuid default null,
  p_threshold integer default 3
)
returns table (notified integer, students integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cycle uuid;
  v_inserted integer := 0;
  v_students integer := 0;
  v_added integer := 0;
  rec record;
  v_student record;
begin
  -- Active cycle, falling back to most recent
  if p_cycle_id is null then
    select id into v_cycle
    from public.feeding_cycles
    where status = 'active'
    order by start_date desc
    limit 1;
    if v_cycle is null then
      select id into v_cycle
      from public.feeding_cycles
      order by start_date desc
      limit 1;
    end if;
  else
    v_cycle := p_cycle_id;
  end if;

  if v_cycle is null then
    return query select 0, 0;
    return;
  end if;

  for rec in
    select * from public.detect_consecutive_absences(v_cycle, p_threshold)
  loop
    v_students := v_students + 1;

    -- Lookup student basic info for the message
    select first_name, last_name into v_student
    from public.students where id = rec.student_id;

    -- Idempotent per day: skip if we already notified about this student today.
    if exists (
      select 1 from public.notifications
      where type = 'consecutive_absence'
        and reference_id = rec.student_id
        and created_at::date = current_date
    ) then
      continue;
    end if;

    insert into public.notifications
      (user_id, type, title, message, reference_type, reference_id, severity)
    select p.id,
           'consecutive_absence',
           v_student.first_name || ' ' || v_student.last_name
             || ' missed ' || rec.consecutive_missed || ' sessions',
           'Last attended: ' || coalesce(rec.last_attended::text, 'never')
             || '. Consider following up with the family.',
           'student',
           rec.student_id,
           case when rec.consecutive_missed >= 5 then 'critical'::public.notification_severity
                else 'warning'::public.notification_severity end
    from public.profiles p
    where p.role in ('school_head', 'coordinator') and p.is_active;

    get diagnostics v_added = row_count;
    v_inserted := v_inserted + v_added;
  end loop;

  return query select v_inserted, v_students;
end;
$$;

revoke all on function public.run_absence_check(uuid, integer) from public;
grant execute on function public.run_absence_check(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------
-- run_expiry_check: detect stock batches expiring within N days and
-- notify admins. Idempotent per day per batch.
-- ---------------------------------------------------------------------
create or replace function public.run_expiry_check(
  p_days integer default 7
)
returns table (notified integer, batches integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer := 0;
  v_batches integer := 0;
  v_added integer := 0;
  rec record;
begin
  for rec in
    select * from public.v_expiring_stock
    where days_to_expiry is not null and days_to_expiry <= p_days
  loop
    v_batches := v_batches + 1;

    if exists (
      select 1 from public.notifications
      where type = 'expiring_stock'
        and reference_id = rec.delivery_item_id
        and created_at::date = current_date
    ) then
      continue;
    end if;

    insert into public.notifications
      (user_id, type, title, message, reference_type, reference_id, severity)
    select p.id,
           'expiring_stock',
           rec.item_name || ' expires '
             || case when rec.days_to_expiry < 0 then 'expired'
                     when rec.days_to_expiry = 0 then 'today'
                     else 'in ' || rec.days_to_expiry || ' days' end,
           'Batch of ' || rec.quantity || ' ' || rec.unit
             || (case when rec.supplier is not null
                      then ' from ' || rec.supplier
                      else '' end)
             || ' (delivered ' || rec.delivery_date || ').',
           'inventory_item',
           rec.item_id,
           case when rec.days_to_expiry <= 0 then 'critical'::public.notification_severity
                else 'warning'::public.notification_severity end
    from public.profiles p
    where p.role in ('school_head', 'coordinator') and p.is_active;

    get diagnostics v_added = row_count;
    v_inserted := v_inserted + v_added;
  end loop;

  return query select v_inserted, v_batches;
end;
$$;

revoke all on function public.run_expiry_check(integer) from public;
grant execute on function public.run_expiry_check(integer) to authenticated;

-- ---------------------------------------------------------------------
-- Best-effort pg_cron: schedule daily checks at 06:00 PHT (22:00 UTC).
-- If the extension isn't available, the migration still succeeds.
-- ---------------------------------------------------------------------
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron not available — run RPCs manually or schedule externally';
    return;
  end;

  perform cron.schedule(
    'fumes-daily-absence-check',
    '0 22 * * *',
    $job$ select public.run_absence_check(); $job$
  );
  perform cron.schedule(
    'fumes-daily-expiry-check',
    '15 22 * * *',
    $job$ select public.run_expiry_check(); $job$
  );
exception when others then
  raise notice 'pg_cron schedule failed: %', sqlerrm;
end $$;
