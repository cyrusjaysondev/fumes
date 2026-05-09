import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  Truck,
  Pencil,
  Archive,
  RotateCcw,
  History,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type { ExpiringStock, InventoryCategory, InventoryItem } from '@/types'
import { NewItemDialog } from './NewItemDialog'
import { EditItemDialog } from './EditItemDialog'
import { CategoriesDialog } from './CategoriesDialog'

interface ItemRow extends InventoryItem {
  category_name: string | null
  status: 'ok' | 'low' | 'out_of_stock'
}

export function InventoryPage() {
  const [rows, setRows] = useState<ItemRow[]>([])
  const [categories, setCategories] = useState<InventoryCategory[]>([])
  const [expiring, setExpiring] = useState<ExpiringStock[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | 'ok' | 'low' | 'out_of_stock'>('')
  const [showArchived, setShowArchived] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [catOpen, setCatOpen] = useState(false)
  const [editing, setEditing] = useState<InventoryItem | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    const [items, cats, exp] = await Promise.all([
      supabase
        .from('inventory_items')
        .select('*, inventory_categories(name)')
        .order('name'),
      supabase.from('inventory_categories').select('*').order('name'),
      supabase
        .from('v_expiring_stock')
        .select('*')
        .lte('days_to_expiry', 7)
        .order('days_to_expiry'),
    ])
    if (items.error) setError(items.error.message)
    else
      setRows(
        (items.data ?? []).map((i) => {
          const item = i as InventoryItem & {
            inventory_categories: { name: string } | null
          }
          const status: ItemRow['status'] =
            item.current_stock <= 0
              ? 'out_of_stock'
              : item.current_stock <= item.minimum_threshold
                ? 'low'
                : 'ok'
          return {
            ...item,
            category_name: item.inventory_categories?.name ?? null,
            status,
          }
        }),
      )
    if (cats.data) setCategories(cats.data)
    if (exp.data) setExpiring(exp.data as ExpiringStock[])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function setActive(item: InventoryItem, next: boolean) {
    setBusy(item.id)
    const { error } = await supabase
      .from('inventory_items')
      .update({ is_active: next })
      .eq('id', item.id)
    setBusy(null)
    if (error) {
      alert(error.message)
      return
    }
    refresh()
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (!showArchived && !r.is_active) return false
      if (catFilter && r.category_id !== catFilter) return false
      if (statusFilter && r.status !== statusFilter) return false
      if (q && !r.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [rows, search, catFilter, statusFilter, showArchived])

  const activeRows = rows.filter((r) => r.is_active)
  const lowCount = activeRows.filter((r) => r.status === 'low').length
  const outCount = activeRows.filter((r) => r.status === 'out_of_stock').length
  const archivedCount = rows.length - activeRows.length

  return (
    <div className="p-8">
      <PageHeader
        title="Inventory"
        description="Stock levels, deliveries, consumption, and adjustments."
        actions={
          <>
            <Link to="/inventory/deliveries">
              <Button variant="ghost">
                <History className="h-4 w-4" />
                Deliveries
              </Button>
            </Link>
            <Link to="/inventory/deliveries/new">
              <Button>
                <Truck className="h-4 w-4" />
                Record delivery
              </Button>
            </Link>
            <Button variant="secondary" onClick={() => setNewOpen(true)}>
              <Plus className="h-4 w-4" />
              New item
            </Button>
            <Button variant="ghost" onClick={() => setCatOpen(true)}>
              Categories
            </Button>
          </>
        }
      />

      {expiring.length > 0 && (
        <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-amber-900">
              {expiring.length} batch{expiring.length === 1 ? '' : 'es'} expiring within 7 days
            </p>
            <ul className="mt-1 text-amber-800">
              {expiring.slice(0, 4).map((e) => (
                <li key={e.delivery_item_id}>
                  {e.item_name} — {e.quantity} {e.unit} · expires {e.expiry_date}
                  {(e.days_to_expiry ?? 0) < 0
                    ? ` (${Math.abs(e.days_to_expiry ?? 0)} days ago)`
                    : ` (${e.days_to_expiry} days)`}
                </li>
              ))}
              {expiring.length > 4 && <li>…and {expiring.length - 4} more</li>}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatCard label="Active items" value={activeRows.length} icon={Package} tone="slate" />
        <StatCard label="Low stock" value={lowCount} icon={AlertTriangle} tone="amber" />
        <StatCard label="Out of stock" value={outCount} icon={Package} tone="red" />
      </div>

      <div className="mb-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items…"
            className="pl-9"
          />
        </div>
        <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'ok' | 'low' | 'out_of_stock' | '')
          }
        >
          <option value="">Any status</option>
          <option value="ok">OK</option>
          <option value="low">Low</option>
          <option value="out_of_stock">Out</option>
        </Select>
      </div>
      <div className="mb-4 flex items-center gap-3 text-sm">
        <label className="flex items-center gap-2 text-slate-600">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Show archived
          {archivedCount > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              {archivedCount}
            </span>
          )}
        </label>
        <p className="text-xs text-slate-500 ml-auto">
          {loading ? 'Loading…' : `${filtered.length} of ${showArchived ? rows.length : activeRows.length}`}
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
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium text-right">On hand</th>
              <th className="px-4 py-3 font-medium text-right">Threshold</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <tr key={r.id} className={!r.is_active ? 'opacity-60' : ''}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/inventory/${r.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {r.name}
                    </Link>
                    {!r.is_active && <StatusBadge tone="slate">archived</StatusBadge>}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{r.category_name ?? '—'}</td>
                <td className="px-4 py-3 text-right font-medium">
                  {r.current_stock} {r.unit}
                </td>
                <td className="px-4 py-3 text-right text-slate-500">
                  {r.minimum_threshold} {r.unit}
                </td>
                <td className="px-4 py-3">
                  {r.is_active ? (
                    <>
                      {r.status === 'ok' && <StatusBadge tone="green">OK</StatusBadge>}
                      {r.status === 'low' && <StatusBadge tone="amber">Low</StatusBadge>}
                      {r.status === 'out_of_stock' && <StatusBadge tone="red">Out</StatusBadge>}
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditing(r)}
                      disabled={busy === r.id}
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                    {r.is_active ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setActive(r, false)}
                        disabled={busy === r.id}
                      >
                        <Archive className="h-4 w-4" />
                        Archive
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setActive(r, true)}
                        disabled={busy === r.id}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Restore
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                  No items match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <NewItemDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        categories={categories}
        onCreated={refresh}
      />
      <EditItemDialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        categories={categories}
        item={editing}
        onSaved={refresh}
      />
      <CategoriesDialog
        open={catOpen}
        onClose={() => setCatOpen(false)}
        onChanged={refresh}
        categories={categories}
      />
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: number
  icon: React.ComponentType<{ className?: string }>
  tone: 'slate' | 'amber' | 'red'
}) {
  const colors: Record<typeof tone, string> = {
    slate: 'text-slate-400',
    amber: 'text-amber-500',
    red: 'text-red-500',
  }
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-slate-500">{label}</p>
        <Icon className={`h-4 w-4 ${colors[tone]}`} />
      </div>
      <p className="text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  )
}
