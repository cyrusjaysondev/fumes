import { useCallback, useEffect, useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Input } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type { SchoolYear } from '@/types'

const schema = z
  .object({
    name: z.string().regex(/^\d{4}-\d{4}$/, 'Format: YYYY-YYYY'),
    start_date: z.string(),
    end_date: z.string(),
    is_current: z.boolean().optional(),
  })
  .refine((d) => new Date(d.end_date) > new Date(d.start_date), {
    message: 'End date must be after start date',
    path: ['end_date'],
  })

type FormValues = z.infer<typeof schema>

export function SchoolYearsPage() {
  const [rows, setRows] = useState<SchoolYear[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<SchoolYear | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('school_years')
      .select('*')
      .order('start_date', { ascending: false })
    if (error) setError(error.message)
    else setRows(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function setCurrent(id: string) {
    setError(null)
    setBusy(id)
    // Unset all current first to avoid the partial unique-index conflict.
    const { error: e1 } = await supabase
      .from('school_years')
      .update({ is_current: false })
      .neq('id', id)
    if (e1) {
      setBusy(null)
      setError(e1.message)
      return
    }
    const { error: e2 } = await supabase
      .from('school_years')
      .update({ is_current: true })
      .eq('id', id)
    setBusy(null)
    if (e2) setError(e2.message)
    else refresh()
  }

  async function deleteYear(year: SchoolYear) {
    if (year.is_current) {
      alert('Mark a different year as current before deleting this one.')
      return
    }
    if (
      !confirm(
        `Delete school year ${year.name}? This also removes all sections and feeding cycles tied to it.`,
      )
    ) {
      return
    }
    setBusy(year.id)
    const { error } = await supabase
      .from('school_years')
      .delete()
      .eq('id', year.id)
    setBusy(null)
    if (error) {
      alert(error.message)
      return
    }
    refresh()
  }

  function openCreate() {
    setEditing(null)
    setDialogOpen(true)
  }
  function openEdit(year: SchoolYear) {
    setEditing(year)
    setDialogOpen(true)
  }

  return (
    <div className="p-8">
      <PageHeader
        title="School Years"
        description="The current school year drives section grouping and feeding cycles."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New school year
          </Button>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Year</th>
              <th className="px-4 py-3 font-medium">Start</th>
              <th className="px-4 py-3 font-medium">End</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((y) => (
              <tr key={y.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{y.name}</td>
                <td className="px-4 py-3 text-slate-600">{y.start_date}</td>
                <td className="px-4 py-3 text-slate-600">{y.end_date}</td>
                <td className="px-4 py-3">
                  {y.is_current ? (
                    <StatusBadge tone="green">Current</StatusBadge>
                  ) : (
                    <StatusBadge tone="slate">Inactive</StatusBadge>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    {!y.is_current && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy === y.id}
                        onClick={() => setCurrent(y.id)}
                      >
                        Set as current
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(y)}
                      aria-label="Edit school year"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      disabled={busy === y.id || y.is_current}
                      onClick={() => deleteYear(y)}
                      aria-label="Delete school year"
                      title={
                        y.is_current
                          ? 'Cannot delete the current year.'
                          : undefined
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                  No school years yet. Create one to get started.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <SchoolYearDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false)
          setEditing(null)
        }}
        onSaved={refresh}
        editing={editing}
      />
    </div>
  )
}

function SchoolYearDialog({
  open,
  onClose,
  onSaved,
  editing,
}: {
  open: boolean
  onClose: () => void
  onSaved: () => void
  editing: SchoolYear | null
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', start_date: '', end_date: '', is_current: false },
  })

  useEffect(() => {
    if (!open) return
    reset(
      editing
        ? {
            name: editing.name,
            start_date: editing.start_date,
            end_date: editing.end_date,
            is_current: editing.is_current,
          }
        : { name: '', start_date: '', end_date: '', is_current: false },
    )
    setSubmitError(null)
  }, [open, editing, reset])

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const payload = {
      name: values.name,
      start_date: values.start_date,
      end_date: values.end_date,
      is_current: values.is_current ?? false,
    }
    let result
    if (editing) {
      // If toggling on `is_current`, clear other rows first to satisfy the
      // partial unique index on (is_current) WHERE is_current.
      if (values.is_current && !editing.is_current) {
        const cleared = await supabase
          .from('school_years')
          .update({ is_current: false })
          .neq('id', editing.id)
        if (cleared.error) {
          setSubmitError(cleared.error.message)
          return
        }
      }
      result = await supabase
        .from('school_years')
        .update(payload)
        .eq('id', editing.id)
    } else {
      if (values.is_current) {
        const cleared = await supabase
          .from('school_years')
          .update({ is_current: false })
          .eq('is_current', true)
        if (cleared.error) {
          setSubmitError(cleared.error.message)
          return
        }
      }
      result = await supabase.from('school_years').insert(payload)
    }
    if (result.error) {
      setSubmitError(result.error.message)
      return
    }
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : 'New school year'}
      description={
        editing
          ? 'Updates apply immediately to sections and cycles.'
          : 'Use a four-digit-dash-four-digit name like 2026-2027.'
      }
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="sy-form"
            disabled={isSubmitting || (!!editing && !isDirty)}
          >
            {isSubmitting
              ? 'Saving…'
              : editing
                ? 'Save changes'
                : 'Create'}
          </Button>
        </>
      }
    >
      <form id="sy-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Year" error={errors.name?.message}>
          <Input placeholder="2026-2027" {...register('name')} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date" error={errors.start_date?.message}>
            <Input type="date" {...register('start_date')} />
          </Field>
          <Field label="End date" error={errors.end_date?.message}>
            <Input type="date" {...register('end_date')} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('is_current')} />
          Set as the current school year
        </label>
        {submitError && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        )}
      </form>
    </Modal>
  )
}
