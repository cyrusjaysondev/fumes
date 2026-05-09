import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Truck } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import type { StockDelivery } from '@/types'

interface DeliveryRow extends StockDelivery {
  line_count: number
  total_qty: number
  received_by_name: string | null
}

export function DeliveriesPage() {
  const [rows, setRows] = useState<DeliveryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    const { data, error } = await supabase
      .from('stock_deliveries')
      .select(
        `*, profiles!stock_deliveries_received_by_fkey(full_name),
         stock_delivery_items(quantity)`,
      )
      .order('delivery_date', { ascending: false })
      .limit(120)
    if (error) setError(error.message)
    else
      setRows(
        (data ?? []).map((d) => {
          const lines = (d.stock_delivery_items ?? []) as Array<{ quantity: number }>
          const total = lines.reduce((s, l) => s + Number(l.quantity), 0)
          const prof = d.profiles as unknown as { full_name: string } | null
          return {
            ...(d as StockDelivery),
            line_count: lines.length,
            total_qty: Math.round(total * 100) / 100,
            received_by_name: prof?.full_name ?? null,
          }
        }),
      )
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) =>
        r.supplier?.toLowerCase().includes(q) ||
        r.reference_number?.toLowerCase().includes(q) ||
        r.delivery_date.includes(q),
    )
  }, [rows, search])

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to="/inventory"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to inventory
      </Link>
      <PageHeader
        title="Stock deliveries"
        description="Past deliveries with line items + supplier info."
        actions={
          <Link to="/inventory/deliveries/new">
            <Button>
              <Truck className="h-4 w-4" />
              Record delivery
            </Button>
          </Link>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by supplier, ref#, or date…"
          className="max-w-sm"
        />
        <p className="text-xs text-slate-500 ml-auto">
          {loading ? 'Loading…' : `${filtered.length} of ${rows.length}`}
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Supplier</th>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium text-right">Items</th>
              <th className="px-4 py-3 font-medium text-right">Total qty</th>
              <th className="px-4 py-3 font-medium">Received by</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-700">
                  <Link
                    to={`/inventory/deliveries/${d.id}`}
                    className="font-medium hover:underline"
                  >
                    {d.delivery_date}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-700">{d.supplier ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600 font-mono text-xs">
                  {d.reference_number ?? '—'}
                </td>
                <td className="px-4 py-3 text-right text-slate-700">{d.line_count}</td>
                <td className="px-4 py-3 text-right font-medium">{d.total_qty}</td>
                <td className="px-4 py-3 text-slate-600">{d.received_by_name ?? '—'}</td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                  No deliveries recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
