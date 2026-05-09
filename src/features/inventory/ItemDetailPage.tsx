import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Sliders,
  Archive,
  RotateCcw,
  Pencil,
  Calendar,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type {
  InventoryCategory,
  InventoryItem,
  ItemLedgerRow,
} from '@/types'
import { AdjustStockDialog } from './AdjustStockDialog'
import { EditItemDialog } from './EditItemDialog'

const movementLabels: Record<string, string> = {
  stock_in: 'Stock in',
  consumption: 'Consumed',
  adjustment: 'Adjustment',
  waste: 'Waste',
  expired: 'Expired',
}

const movementTones: Record<string, 'green' | 'red' | 'amber' | 'slate' | 'blue'> = {
  stock_in: 'green',
  consumption: 'blue',
  adjustment: 'slate',
  waste: 'amber',
  expired: 'red',
}

interface BatchRow {
  id: string
  delivery_id: string
  delivery_date: string
  supplier: string | null
  quantity: number
  expiry_date: string | null
}

export function ItemDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [item, setItem] = useState<InventoryItem | null>(null)
  const [ledger, setLedger] = useState<ItemLedgerRow[]>([])
  const [batches, setBatches] = useState<BatchRow[]>([])
  const [categories, setCategories] = useState<InventoryCategory[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [adjOpen, setAdjOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const [it, lg, bt, cats] = await Promise.all([
      supabase.from('inventory_items').select('*').eq('id', id).single(),
      supabase
        .from('v_item_ledger')
        .select('*')
        .eq('item_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('stock_delivery_items')
        .select(
          'id, delivery_id, quantity, expiry_date, stock_deliveries(delivery_date, supplier)',
        )
        .eq('item_id', id)
        .order('expiry_date', { ascending: true, nullsFirst: false }),
      supabase.from('inventory_categories').select('*').order('name'),
    ])
    if (it.error) setError(it.error.message)
    else setItem(it.data as InventoryItem)
    if (lg.data) setLedger(lg.data as ItemLedgerRow[])
    if (cats.data) setCategories(cats.data)
    setBatches(
      (bt.data ?? []).map((row) => {
        const d = row.stock_deliveries as unknown as {
          delivery_date: string
          supplier: string | null
        } | null
        return {
          id: row.id,
          delivery_id: row.delivery_id,
          delivery_date: d?.delivery_date ?? '',
          supplier: d?.supplier ?? null,
          quantity: Number(row.quantity),
          expiry_date: row.expiry_date ?? null,
        }
      }),
    )
    setLoading(false)
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function setActive(next: boolean) {
    if (!item) return
    if (next === false && !confirm(`Archive ${item.name}?`)) return
    setBusy(true)
    const { error } = await supabase
      .from('inventory_items')
      .update({ is_active: next })
      .eq('id', item.id)
    setBusy(false)
    if (error) alert(error.message)
    else refresh()
  }

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading…</div>
  if (!item) {
    return (
      <div className="p-8">
        <p className="text-sm text-slate-500">{error ?? 'Item not found.'}</p>
        <Link to="/inventory" className="text-sm text-brand-600 hover:underline">
          Back to inventory
        </Link>
      </div>
    )
  }

  const status =
    item.current_stock <= 0
      ? 'out_of_stock'
      : item.current_stock <= item.minimum_threshold
        ? 'low'
        : 'ok'

  const today = new Date().toISOString().slice(0, 10)
  function batchTone(expiry: string | null): 'green' | 'amber' | 'red' | 'slate' {
    if (!expiry) return 'slate'
    if (expiry < today) return 'red'
    const days =
      (new Date(expiry).getTime() - new Date(today).getTime()) / 86_400_000
    if (days <= 7) return 'amber'
    return 'green'
  }

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to="/inventory"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to inventory
      </Link>
      <PageHeader
        title={item.name}
        description={`On hand ${item.current_stock} ${item.unit} · threshold ${item.minimum_threshold} ${item.unit}${item.is_active ? '' : ' · archived'}`}
        actions={
          <>
            {item.is_active && (
              <Button onClick={() => setAdjOpen(true)}>
                <Sliders className="h-4 w-4" />
                Adjust
              </Button>
            )}
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            {item.is_active ? (
              <Button variant="ghost" onClick={() => setActive(false)} disabled={busy}>
                <Archive className="h-4 w-4" />
                Archive
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setActive(true)} disabled={busy}>
                <RotateCcw className="h-4 w-4" />
                Restore
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Stat label="Current stock" value={`${item.current_stock} ${item.unit}`} />
        <Stat label="Minimum threshold" value={`${item.minimum_threshold} ${item.unit}`} />
        <Stat
          label="Status"
          value={
            !item.is_active
              ? 'Archived'
              : status === 'ok'
                ? 'OK'
                : status === 'low'
                  ? 'Low'
                  : 'Out of stock'
          }
          tone={
            !item.is_active
              ? undefined
              : status === 'ok'
                ? 'green'
                : status === 'low'
                  ? 'amber'
                  : 'red'
          }
        />
      </div>

      {batches.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white mb-6">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-medium text-slate-700">
              Batches{' '}
              <span className="text-slate-400 font-normal">
                ({batches.length} delivered)
              </span>
            </h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Delivered</th>
                <th className="px-4 py-2 font-medium">Supplier</th>
                <th className="px-4 py-2 font-medium text-right">Qty</th>
                <th className="px-4 py-2 font-medium">Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-2 text-slate-600">{b.delivery_date}</td>
                  <td className="px-4 py-2 text-slate-700">{b.supplier ?? '—'}</td>
                  <td className="px-4 py-2 text-right font-medium">
                    {b.quantity} {item.unit}
                  </td>
                  <td className="px-4 py-2">
                    {b.expiry_date ? (
                      <StatusBadge tone={batchTone(b.expiry_date)}>
                        {b.expiry_date}
                      </StatusBadge>
                    ) : (
                      <span className="text-xs text-slate-400">no expiry</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="px-5 py-3 border-b border-slate-100">
          <h2 className="text-sm font-medium text-slate-700">
            Ledger <span className="text-slate-400">({ledger.length})</span>
          </h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Type</th>
              <th className="px-4 py-2 font-medium text-right">Δ</th>
              <th className="px-4 py-2 font-medium text-right">Balance</th>
              <th className="px-4 py-2 font-medium">Source</th>
              <th className="px-4 py-2 font-medium">By</th>
              <th className="px-4 py-2 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ledger.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2 text-slate-600 text-xs">
                  {new Date(r.created_at!).toLocaleString()}
                </td>
                <td className="px-4 py-2">
                  <StatusBadge tone={movementTones[r.movement_type!]}>
                    {movementLabels[r.movement_type!]}
                  </StatusBadge>
                </td>
                <td
                  className={`px-4 py-2 text-right font-medium ${
                    (r.quantity ?? 0) >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {(r.quantity ?? 0) >= 0 ? '+' : ''}
                  {r.quantity} {r.unit}
                </td>
                <td className="px-4 py-2 text-right text-slate-700">
                  {r.running_balance} {r.unit}
                </td>
                <td className="px-4 py-2 text-xs">
                  <SourceLink
                    type={r.reference_type}
                    id={r.reference_id}
                  />
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {r.created_by_name ?? '—'}
                </td>
                <td className="px-4 py-2 text-slate-500 text-xs">{r.notes ?? '—'}</td>
              </tr>
            ))}
            {ledger.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">
                  No movements yet. Record a delivery to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <AdjustStockDialog
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        item={item}
        onSaved={refresh}
      />
      <EditItemDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        categories={categories}
        item={item}
        onSaved={refresh}
      />
    </div>
  )
}

function SourceLink({ type, id }: { type: string | null; id: string | null }) {
  if (!type || !id) return <span className="text-slate-400">—</span>
  if (type === 'delivery')
    return (
      <Link
        to={`/inventory/deliveries/${id}`}
        className="text-brand-600 hover:underline"
      >
        Delivery
      </Link>
    )
  if (type === 'session')
    return (
      <Link
        to={`/attendance/${id}`}
        className="text-brand-600 hover:underline"
      >
        Session
      </Link>
    )
  return <span className="text-slate-500">{type}</span>
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: 'green' | 'amber' | 'red'
}) {
  const colorClass: Record<string, string> = {
    green: 'text-emerald-700',
    amber: 'text-amber-700',
    red: 'text-red-700',
  }
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tone ? colorClass[tone] : 'text-slate-900'}`}>
        {value}
      </p>
    </div>
  )
}
