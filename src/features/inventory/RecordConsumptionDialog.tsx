import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import type { InventoryItem } from '@/types'

interface ConsumptionLine {
  id: string
  item_id: string
  quantity_used: number
}

const newLine = (): ConsumptionLine => ({
  id: crypto.randomUUID(),
  item_id: '',
  quantity_used: 0,
})

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  sessionId: string
  /** Items already consumed in this session, to disable in selects */
  alreadyConsumedItemIds?: string[]
}

export function RecordConsumptionDialog({
  open,
  onClose,
  onSaved,
  sessionId,
  alreadyConsumedItemIds = [],
}: Props) {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [lines, setLines] = useState<ConsumptionLine[]>([newLine()])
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
    if (open) {
      load()
      setLines([newLine()])
      setError(null)
    }
  }, [open, load])

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items])

  function updateLine(id: string, patch: Partial<ConsumptionLine>) {
    setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  }

  const validLines = lines.filter((l) => l.item_id && l.quantity_used > 0)
  const canSubmit = !submitting && validLines.length > 0

  async function submit() {
    setError(null)
    setSubmitting(true)
    // Pre-flight: make sure each requested qty is available.
    for (const l of validLines) {
      const it = itemMap.get(l.item_id)
      if (it && Number(it.current_stock) < l.quantity_used) {
        setSubmitting(false)
        setError(
          `Not enough ${it.name}: ${it.current_stock} ${it.unit} on hand, ${l.quantity_used} requested.`,
        )
        return
      }
    }
    const payload = validLines.map((l) => ({
      session_id: sessionId,
      item_id: l.item_id,
      quantity_used: l.quantity_used,
    }))
    const { error: cErr } = await supabase
      .from('session_consumption')
      .insert(payload)
    setSubmitting(false)
    if (cErr) {
      setError(cErr.message)
      return
    }
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record consumption"
      description="Stock levels update automatically. Re-recording the same item is blocked by the unique constraint."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {submitting ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {lines.map((l) => {
          const item = l.item_id ? itemMap.get(l.item_id) : null
          return (
            <div
              key={l.id}
              className="grid grid-cols-12 gap-2 items-end rounded-lg bg-slate-50 px-3 py-3"
            >
              <div className="col-span-7">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Item
                </label>
                <Select
                  value={l.item_id}
                  onChange={(e) =>
                    updateLine(l.id, { item_id: e.target.value })
                  }
                >
                  <option value="">— select —</option>
                  {items
                    .filter(
                      (i) => !alreadyConsumedItemIds.includes(i.id),
                    )
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} (on hand: {i.current_stock} {i.unit})
                      </option>
                    ))}
                </Select>
              </div>
              <div className="col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Qty {item ? `(${item.unit})` : ''}
                </label>
                <Input
                  type="number"
                  step="0.1"
                  value={l.quantity_used || ''}
                  onChange={(e) =>
                    updateLine(l.id, {
                      quantity_used: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div className="col-span-1 flex justify-end">
                <button
                  type="button"
                  disabled={lines.length === 1}
                  onClick={() =>
                    setLines((ls) =>
                      ls.length > 1 ? ls.filter((x) => x.id !== l.id) : ls,
                    )
                  }
                  className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          )
        })}

        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, newLine()])}
          className="inline-flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700"
        >
          <Plus className="h-4 w-4" /> Add another item
        </button>

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
      </div>
    </Modal>
  )
}
