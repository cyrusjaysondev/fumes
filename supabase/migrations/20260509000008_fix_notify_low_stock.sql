-- =====================================================================
-- Fix: notify_low_stock must run as SECURITY DEFINER so the trigger can
-- write notifications when a non-school_head user causes the stock change.
-- Without this, an UPDATE to inventory_items.current_stock by a coordinator
-- (or any cascading insert from session_consumption) hits the RLS policy
-- on public.notifications and the entire transaction rolls back.
-- =====================================================================

create or replace function public.notify_low_stock()
returns trigger
language plpgsql
security definer
set search_path = public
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
