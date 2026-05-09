import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type { StockDelivery } from '@/types'

interface LineRow {
  id: string
  item_id: string
  item_name: string
  unit: string
  quantity: number
  unit_cost: number | null
  expiry_date: string | null
}

export function DeliveryDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [delivery, setDelivery] = useState<StockDelivery | null>(null)
  const [receivedBy, setReceivedBy] = useState<string | null>(null)
  const [lines, setLines] = useState<LineRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const [d, items] = await Promise.all([
      supabase
        .from('stock_deliveries')
        .select(
          `*, profiles!stock_deliveries_received_by_fkey(full_name)`,
        )
        .eq('id', id)
        .single(),
      supabase
        .from('stock_delivery_items')
        .select('id, item_id, quantity, unit_cost, expiry_date, inventory_items(name, unit)')
        .eq('delivery_id', id),
    ])
    if (d.error) {
      setError(d.error.message)
    } else {
      const prof = d.data.profiles as unknown as { full_name: string } | null
      setReceivedBy(prof?.full_name ?? null)
      setDelivery(d.data as unknown as StockDelivery)
    }
    setLines(
      (items.data ?? []).map((row) => {
        const item = row.inventory_items as unknown as { name: string; unit: string } | null
        return {
          id: row.id,
          item_id: row.item_id,
          item_name: item?.name ?? '—',
          unit: item?.unit ?? '',
          quantity: Number(row.quantity),
          unit_cost: row.unit_cost === null ? null : Number(row.unit_cost),
          expiry_date: row.expiry_date ?? null,
        }
      }),
    )
    setLoading(false)
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading…</div>
  if (!delivery) {
    return (
      <div className="p-8">
        <p className="text-sm text-slate-500">{error ?? 'Delivery not found.'}</p>
        <Link to="/inventory/deliveries" className="text-sm text-brand-600 hover:underline">
          Back to deliveries
        </Link>
      </div>
    )
  }

  const total = lines.reduce((s, l) => s + l.quantity, 0)
  const totalCost = lines.reduce(
    (s, l) => (l.unit_cost == null ? s : s + l.unit_cost * l.quantity),
    0,
  )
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
    <div className="p-8 max-w-4xl">
      <Link
        to="/inventory/deliveries"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to deliveries
      </Link>
      <PageHeader
        title={`Delivery · ${delivery.delivery_date}`}
        description={
          [
            delivery.supplier && `Supplier ${delivery.supplier}`,
            delivery.reference_number && `Ref# ${delivery.reference_number}`,
            receivedBy && `Received by ${receivedBy}`,
          ]
            .filter(Boolean)
            .join(' · ') || undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Stat label="Line items" value={lines.length} />
        <Stat label="Total quantity" value={Math.round(total * 100) / 100} />
        {totalCost > 0 && (
          <Stat label="Total cost" value={`₱ ${(Math.round(totalCost * 100) / 100).toLocaleString()}`} />
        )}
      </div>

      {delivery.notes && (
        <div className="mb-6 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <span className="font-medium text-slate-900">Notes:</span> {delivery.notes}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 font-medium text-right">Quantity</th>
              <th className="px-4 py-3 font-medium text-right">Unit cost</th>
              <th className="px-4 py-3 font-medium text-right">Subtotal</th>
              <th className="px-4 py-3 font-medium">Expires</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2">
                  <Link
                    to={`/inventory/${l.item_id}`}
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {l.item_name}
                  </Link>
                </td>
                <td className="px-4 py-2 text-right">
                  {l.quantity} {l.unit}
                </td>
                <td className="px-4 py-2 text-right text-slate-600">
                  {l.unit_cost != null ? `₱ ${l.unit_cost}` : '—'}
                </td>
                <td className="px-4 py-2 text-right font-medium">
                  {l.unit_cost != null
                    ? `₱ ${(Math.round(l.unit_cost * l.quantity * 100) / 100).toLocaleString()}`
                    : '—'}
                </td>
                <td className="px-4 py-2">
                  {l.expiry_date ? (
                    <StatusBadge tone={batchTone(l.expiry_date)}>
                      {l.expiry_date}
                    </StatusBadge>
                  ) : (
                    <span className="text-xs text-slate-400">no expiry</span>
                  )}
                </td>
              </tr>
            ))}
            {lines.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400 text-sm">
                  This delivery has no recorded line items.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-xl font-semibold text-slate-900 mt-1">{value}</p>
    </div>
  )
}
