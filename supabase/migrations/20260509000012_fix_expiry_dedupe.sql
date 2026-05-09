-- =====================================================================
-- Fix: run_expiry_check was not idempotent.
-- The dedupe SELECT compared reference_id to delivery_item_id, but the
-- INSERT writes reference_id = item_id (so deep-linking points at the
-- inventory item). The two never matched, so re-running the check on
-- the same day would insert duplicate notifications.
--
-- This patch dedupes per (item_id, day), which also has the nice side
-- effect of collapsing multiple expiring batches of the same item into
-- a single notification per day.
-- =====================================================================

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

    -- Idempotent per (item, day): same item won't fire twice in 24h
    if exists (
      select 1 from public.notifications
      where type = 'expiring_stock'
        and reference_id = rec.item_id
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
