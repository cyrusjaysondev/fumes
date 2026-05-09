import { useCallback, useEffect, useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type { CycleStatus, FeedingCycle, SchoolYear } from '@/types'

const schema = z
  .object({
    name: z.string().min(2),
    school_year_id: z.string().uuid(),
    start_date: z.string(),
    end_date: z.string(),
    target_days: z.number().int().positive(),
    status: z.enum(['planned', 'active', 'completed', 'cancelled']),
  })
  .refine((d) => new Date(d.end_date) > new Date(d.start_date), {
    message: 'End date must be after start date',
    path: ['end_date'],
  })

type FormValues = z.infer<typeof schema>

const tones: Record<CycleStatus, 'green' | 'slate' | 'blue' | 'red'> = {
  planned: 'blue',
  active: 'green',
  completed: 'slate',
  cancelled: 'red',
}

export function FeedingCyclesPage() {
  const [rows, setRows] = useState<FeedingCycle[]>([])
  const [years, setYears] = useState<SchoolYear[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<FeedingCycle | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    const [c, y] = await Promise.all([
      supabase
        .from('feeding_cycles')
        .select('*')
        .order('start_date', { ascending: false }),
      supabase
        .from('school_years')
        .select('*')
        .order('start_date', { ascending: false }),
    ])
    if (c.error) setError(c.error.message)
    else setRows(c.data)
    if (y.data) setYears(y.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function changeStatus(id: string, status: CycleStatus) {
    setBusy(id)
    const { error } = await supabase
      .from('feeding_cycles')
      .update({ status })
      .eq('id', id)
    setBusy(null)
    if (error) alert(error.message)
    else refresh()
  }

  async function deleteCycle(c: FeedingCycle) {
    if (
      !confirm(
        `Delete cycle "${c.name}"? All feeding sessions and attendance records under it will also be removed.`,
      )
    ) {
      return
    }
    setBusy(c.id)
    const { error } = await supabase
      .from('feeding_cycles')
      .delete()
      .eq('id', c.id)
    setBusy(null)
    if (error) alert(error.message)
    else refresh()
  }

  function openCreate() {
    setEditing(null)
    setDialogOpen(true)
  }
  function openEdit(c: FeedingCycle) {
    setEditing(c)
    setDialogOpen(true)
  }

  return (
    <div className="p-8">
      <PageHeader
        title="Feeding Cycles"
        description="A cycle groups feeding sessions across the school year (DepEd default: 120 days)."
        actions={
          <Button onClick={openCreate} disabled={years.length === 0}>
            <Plus className="h-4 w-4" />
            New cycle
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
              <th className="px-4 py-3 font-medium">Cycle</th>
              <th className="px-4 py-3 font-medium">School Year</th>
              <th className="px-4 py-3 font-medium">Span</th>
              <th className="px-4 py-3 font-medium">Target</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((c) => {
              const year = years.find((y) => y.id === c.school_year_id)
              return (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                  <td className="px-4 py-3 text-slate-700">{year?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {c.start_date} → {c.end_date}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c.target_days} days</td>
                  <td className="px-4 py-3">
                    <select
                      value={c.status}
                      disabled={busy === c.id}
                      onChange={(e) =>
                        changeStatus(c.id, e.target.value as CycleStatus)
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="planned">Planned</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    <span className="ml-2">
                      <StatusBadge tone={tones[c.status]}>{c.status}</StatusBadge>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEdit(c)}
                        disabled={busy === c.id}
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => deleteCycle(c)}
                        disabled={busy === c.id}
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                  No cycles yet. Create one for the current school year.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <CycleDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false)
          setEditing(null)
        }}
        onSaved={refresh}
        years={years}
        editing={editing}
      />
    </div>
  )
}

function CycleDialog({
  open,
  onClose,
  onSaved,
  years,
  editing,
}: {
  open: boolean
  onClose: () => void
  onSaved: () => void
  years: SchoolYear[]
  editing: FeedingCycle | null
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const current = years.find((y) => y.is_current) ?? years[0]
  const isEdit = editing !== null

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      school_year_id: current?.id ?? '',
      start_date: '',
      end_date: '',
      target_days: 120,
      status: 'planned',
    },
  })

  useEffect(() => {
    if (!open) return
    setSubmitError(null)
    if (editing) {
      reset({
        name: editing.name,
        school_year_id: editing.school_year_id,
        start_date: editing.start_date,
        end_date: editing.end_date,
        target_days: editing.target_days,
        status: editing.status,
      })
    } else {
      reset({
        name: '',
        school_year_id: current?.id ?? '',
        start_date: '',
        end_date: '',
        target_days: 120,
        status: 'planned',
      })
    }
  }, [open, editing, current, reset])

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    if (isEdit && editing) {
      const { error } = await supabase
        .from('feeding_cycles')
        .update(values)
        .eq('id', editing.id)
      if (error) {
        setSubmitError(error.message)
        return
      }
    } else {
      const { error } = await supabase.from('feeding_cycles').insert(values)
      if (error) {
        setSubmitError(error.message)
        return
      }
    }
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit feeding cycle' : 'New feeding cycle'}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="cyc-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="cyc-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <Field label="Cycle name" error={errors.name?.message}>
          <Input placeholder="SBFP 2026-2027" autoFocus {...register('name')} />
        </Field>
        <Field label="School year" error={errors.school_year_id?.message}>
          <Select {...register('school_year_id')}>
            {years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
                {y.is_current ? ' (current)' : ''}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start" error={errors.start_date?.message}>
            <Input type="date" {...register('start_date')} />
          </Field>
          <Field label="End" error={errors.end_date?.message}>
            <Input type="date" {...register('end_date')} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target days" error={errors.target_days?.message}>
            <Input
              type="number"
              {...register('target_days', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Status" error={errors.status?.message}>
            <Select {...register('status')}>
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </Field>
        </div>
        {submitError && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        )}
      </form>
    </Modal>
  )
}
