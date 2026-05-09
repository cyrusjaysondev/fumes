-- =====================================================================
-- Phase 5: Inventory views
--   - v_expiring_stock: deliveries whose batches expire soon
--   - v_item_ledger:    full ledger per item with running balance
-- =====================================================================

-- ---------------------------------------------------------------------
-- Expiring stock — anything with expiry_date within 14 days (or already
-- expired). The UI filters further (e.g., < 7 days for warning).
-- ---------------------------------------------------------------------
create or replace view public.v_expiring_stock as
select
  sdi.id as delivery_item_id,
  sdi.delivery_id,
  sdi.item_id,
  ii.name as item_name,
  ii.unit,
  ii.category_id,
  sdi.quantity,
  sdi.expiry_date,
  (sdi.expiry_date - current_date) as days_to_expiry,
  sd.delivery_date,
  sd.supplier
from public.stock_delivery_items sdi
join public.inventory_items ii on ii.id = sdi.item_id
join public.stock_deliveries sd on sd.id = sdi.delivery_id
where sdi.expiry_date is not null
  and sdi.expiry_date <= current_date + interval '14 days';

grant select on public.v_expiring_stock to authenticated;

-- ---------------------------------------------------------------------
-- Per-item ledger with running balance.
-- Useful for /inventory/:id history view.
-- ---------------------------------------------------------------------
create or replace view public.v_item_ledger as
select
  m.id,
  m.item_id,
  ii.name as item_name,
  ii.unit,
  m.movement_type,
  m.quantity,
  sum(m.quantity) over (
    partition by m.item_id
    order by m.created_at, m.id
    rows between unbounded preceding and current row
  ) as running_balance,
  m.reference_type,
  m.reference_id,
  m.notes,
  m.created_by,
  p.full_name as created_by_name,
  m.created_at
from public.stock_movements m
join public.inventory_items ii on ii.id = m.item_id
left join public.profiles p on p.id = m.created_by;

grant select on public.v_item_ledger to authenticated;
