import { useState } from 'react'
import { Plus, Trash2, Pencil, Check, X } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import type { InventoryCategory } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
  onChanged: () => void
  categories: InventoryCategory[]
}

export function CategoriesDialog({ open, onClose, onChanged, categories }: Props) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  async function add() {
    setError(null)
    if (!name.trim()) return
    const { error } = await supabase
      .from('inventory_categories')
      .insert({ name: name.trim() })
    if (error) setError(error.message)
    else {
      setName('')
      onChanged()
    }
  }

  async function remove(c: InventoryCategory) {
    if (
      !confirm(
        `Delete category "${c.name}"? Items currently in this category will become uncategorised.`,
      )
    ) {
      return
    }
    setBusy(c.id)
    const { error } = await supabase
      .from('inventory_categories')
      .delete()
      .eq('id', c.id)
    setBusy(null)
    if (error) setError(error.message)
    else onChanged()
  }

  function startEdit(c: InventoryCategory) {
    setEditingId(c.id)
    setEditingName(c.name)
  }

  async function saveEdit() {
    if (!editingId) return
    const trimmed = editingName.trim()
    if (!trimmed) {
      setEditingId(null)
      return
    }
    setBusy(editingId)
    const { error } = await supabase
      .from('inventory_categories')
      .update({ name: trimmed })
      .eq('id', editingId)
    setBusy(null)
    if (error) {
      setError(error.message)
      return
    }
    setEditingId(null)
    setEditingName('')
    onChanged()
  }

  return (
    <Modal open={open} onClose={onClose} title="Inventory categories">
      <div className="space-y-3">
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New category…"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
          <Button onClick={add} disabled={!name.trim()}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
        <ul className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-64 overflow-y-auto">
          {categories.map((c) => {
            const isEditing = editingId === c.id
            return (
              <li
                key={c.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                {isEditing ? (
                  <>
                    <Input
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          saveEdit()
                        }
                        if (e.key === 'Escape') {
                          e.preventDefault()
                          setEditingId(null)
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="text-emerald-600 hover:text-emerald-700"
                      disabled={busy === c.id}
                      onClick={saveEdit}
                      title="Save"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="text-slate-400 hover:text-slate-600"
                      onClick={() => setEditingId(null)}
                      title="Cancel"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-slate-700 flex-1">{c.name}</span>
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="text-slate-400 hover:text-slate-700"
                      title="Rename"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(c)}
                      disabled={busy === c.id}
                      className="text-slate-400 hover:text-red-600 disabled:opacity-50"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </li>
            )
          })}
          {categories.length === 0 && (
            <li className="px-3 py-4 text-sm text-slate-400 text-center">
              No categories yet.
            </li>
          )}
        </ul>
      </div>
    </Modal>
  )
}
