import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import type { InventoryItem } from '@/types'

interface LineItem {
  id: string // local id only
  item_id: string
  quantity: number
  expiry_date: string
  unit_cost: number | null
}

const newLine = (): LineItem => ({
  id: crypto.randomUUID(),
  item_id: '',
  quantity: 0,
  expiry_date: '',
  unit_cost: null,
})

export function RecordDeliveryPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<InventoryItem[]>([])
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [supplier, setSupplier] = useState('')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<LineItem[]>([newLine()])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('is_active', true)
      .order('name')
    if (data) setItems(data)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const itemMap = useMemo(
    () => new Map(items.map((i) => [i.id, i])),
    [items],
  )

  function updateLine(id: string, patch: Partial<LineItem>) {
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }
  function removeLine(id: string) {
    setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.id !== id) : ls))
  }
  function addLine() {
    setLines((ls) => [...ls, newLine()])
  }

  const validLines = lines.filter((l) => l.item_id && l.quantity > 0)
  const canSubmit = !submitting && validLines.length > 0

  async function submit() {
    setError(null)
    setSubmitting(true)

    const { data: delivery, error: dErr } = await supabase
      .from('stock_deliveries')
      .insert({
        delivery_date: date,
        supplier: supplier || null,
        reference_number: reference || null,
        notes: notes || null,
      })
      .select('id')
      .single()
    if (dErr || !delivery) {
      setSubmitting(false)
      setError(dErr?.message ?? 'Could not create delivery')
      return
    }

    const payload = validLines.map((l) => ({
      delivery_id: delivery.id,
      item_id: l.item_id,
      quantity: l.quantity,
      expiry_date: l.expiry_date || null,
      unit_cost: l.unit_cost,
    }))
    const { error: lErr } = await supabase
      .from('stock_delivery_items')
      .insert(payload)

    setSubmitting(false)
    if (lErr) {
      setError(lErr.message)
      return
    }
    navigate('/inventory')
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
        title="Record delivery"
        description="Header info plus one or more line items. Stock levels update automatically."
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Delivery info</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Delivery date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Supplier" hint="Optional">
            <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </Field>
          <Field label="Reference / DR #" hint="Optional">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
          <Field label="Notes" hint="Optional">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Line items</h2>
          <Button variant="secondary" onClick={addLine}>
            <Plus className="h-4 w-4" /> Add line
          </Button>
        </div>
        <div className="space-y-3">
          {lines.map((l) => {
            const item = l.item_id ? itemMap.get(l.item_id) : null
            return (
              <div
                key={l.id}
                className="grid grid-cols-12 gap-2 items-end rounded-lg bg-slate-50 px-3 py-3"
              >
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Item
                  </label>
                  <Select
                    value={l.item_id}
                    onChange={(e) => updateLine(l.id, { item_id: e.target.value })}
                  >
                    <option value="">— select —</option>
                    {items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.unit})
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-6 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Qty {item ? `(${item.unit})` : ''}
                  </label>
                  <Input
                    type="number"
                    step="0.1"
                    value={l.quantity || ''}
                    onChange={(e) =>
                      updateLine(l.id, { quantity: Number(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="col-span-6 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Unit cost
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={l.unit_cost ?? ''}
                    onChange={(e) =>
                      updateLine(l.id, {
                        unit_cost: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </div>
                <div className="col-span-10 sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Expires
                  </label>
                  <Input
                    type="date"
                    value={l.expiry_date}
                    onChange={(e) => updateLine(l.id, { expiry_date: e.target.value })}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeLine(l.id)}
                    disabled={lines.length === 1}
                    className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                    title="Remove line"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <Link to="/inventory">
          <Button variant="secondary" type="button">
            Cancel
          </Button>
        </Link>
        <Button onClick={submit} disabled={!canSubmit}>
          {submitting
            ? 'Saving…'
            : `Record delivery (${validLines.length} item${validLines.length === 1 ? '' : 's'})`}
        </Button>
      </div>
    </div>
  )
}
