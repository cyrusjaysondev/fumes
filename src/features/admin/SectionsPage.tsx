import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import type { GradeLevel, Profile, SchoolYear, Section } from '@/types'

const schema = z.object({
  name: z.string().min(1, 'Required'),
  grade_level_id: z.number().int().min(0),
  school_year_id: z.string().uuid(),
  adviser_id: z.string().uuid().or(z.literal('')).optional(),
})

type FormValues = z.infer<typeof schema>

export function SectionsPage() {
  const [sections, setSections] = useState<Section[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [years, setYears] = useState<SchoolYear[]>([])
  const [advisers, setAdvisers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Section | null>(null)
  const [yearFilter, setYearFilter] = useState<string>('')

  const refresh = useCallback(async () => {
    setLoading(true)
    const [secs, gls, sys, profs] = await Promise.all([
      supabase
        .from('sections')
        .select('*')
        .order('grade_level_id', { ascending: true })
        .order('name'),
      supabase
        .from('grade_levels')
        .select('*')
        .order('order_index', { ascending: true }),
      supabase
        .from('school_years')
        .select('*')
        .order('start_date', { ascending: false }),
      supabase
        .from('profiles')
        .select('*')
        .eq('is_active', true)
        .order('full_name'),
    ])
    if (secs.error) setError(secs.error.message)
    else setSections(secs.data)
    if (gls.data) setGrades(gls.data)
    if (sys.data) {
      setYears(sys.data)
      if (!yearFilter) {
        const cur = sys.data.find((y) => y.is_current)
        if (cur) setYearFilter(cur.id)
      }
    }
    if (profs.data) setAdvisers(profs.data)
    setLoading(false)
  }, [yearFilter])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filtered = useMemo(
    () =>
      sections.filter((s) =>
        yearFilter ? s.school_year_id === yearFilter : true,
      ),
    [sections, yearFilter],
  )

  function gradeLabel(id: number) {
    return grades.find((g) => g.id === id)?.name ?? '—'
  }
  function yearLabel(id: string) {
    return years.find((y) => y.id === id)?.name ?? id
  }

  async function changeAdviser(sectionId: string, adviserId: string | null) {
    const { error } = await supabase
      .from('sections')
      .update({ adviser_id: adviserId })
      .eq('id', sectionId)
    if (error) alert(error.message)
    else refresh()
  }

  async function deleteSection(section: Section) {
    const label = `${gradeLabel(section.grade_level_id)} — ${section.name}`
    if (
      !confirm(
        `Delete section "${label}"? Students currently in this section will be unassigned.`,
      )
    ) {
      return
    }
    const { error } = await supabase
      .from('sections')
      .delete()
      .eq('id', section.id)
    if (error) alert(error.message)
    else refresh()
  }

  function openCreate() {
    setEditing(null)
    setDialogOpen(true)
  }
  function openEdit(section: Section) {
    setEditing(section)
    setDialogOpen(true)
  }
  function closeDialog() {
    setDialogOpen(false)
    setEditing(null)
  }

  return (
    <div className="p-8">
      <PageHeader
        title="Sections"
        description="Class sections grouped by grade level and school year."
        actions={
          <Button onClick={openCreate} disabled={years.length === 0}>
            <Plus className="h-4 w-4" />
            New section
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <Select
          className="max-w-xs"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
        >
          <option value="">All school years</option>
          {years.map((y) => (
            <option key={y.id} value={y.id}>
              {y.name} {y.is_current ? '(current)' : ''}
            </option>
          ))}
        </Select>
        <p className="text-xs text-slate-500 ml-auto">
          {loading ? 'Loading…' : `${filtered.length} sections`}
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
              <th className="px-4 py-3 font-medium">Grade</th>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium">School year</th>
              <th className="px-4 py-3 font-medium">Adviser</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 text-slate-700">{gradeLabel(s.grade_level_id)}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                <td className="px-4 py-3 text-slate-600">{yearLabel(s.school_year_id)}</td>
                <td className="px-4 py-3">
                  <select
                    value={s.adviser_id ?? ''}
                    onChange={(e) =>
                      changeAdviser(s.id, e.target.value || null)
                    }
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    <option value="">— unassigned —</option>
                    {advisers.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.full_name} ({a.role})
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(s)}
                      aria-label="Edit section"
                    >
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => deleteSection(s)}
                      aria-label="Delete section"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                  {sections.length === 0
                    ? 'No sections yet. Create one to get started.'
                    : 'No sections match this filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {dialogOpen && (
        <SectionDialog
          key={editing?.id ?? 'new'}
          onClose={closeDialog}
          onSaved={refresh}
          initial={editing}
          years={years}
          grades={grades}
          advisers={advisers}
        />
      )}
    </div>
  )
}

function SectionDialog({
  onClose,
  onSaved,
  initial,
  years,
  grades,
  advisers,
}: {
  onClose: () => void
  onSaved: () => void
  initial: Section | null
  years: SchoolYear[]
  grades: GradeLevel[]
  advisers: Profile[]
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isEdit = initial !== null
  const currentYear = years.find((y) => y.is_current)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? {
          name: initial.name,
          grade_level_id: initial.grade_level_id,
          school_year_id: initial.school_year_id,
          adviser_id: initial.adviser_id ?? '',
        }
      : {
          name: '',
          grade_level_id: 1,
          school_year_id: currentYear?.id ?? years[0]?.id ?? '',
          adviser_id: '',
        },
  })

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const payload = {
      name: values.name,
      grade_level_id: values.grade_level_id,
      school_year_id: values.school_year_id,
      adviser_id: values.adviser_id || null,
    }
    const { error } = isEdit
      ? await supabase.from('sections').update(payload).eq('id', initial!.id)
      : await supabase.from('sections').insert(payload)
    if (error) {
      setSubmitError(error.message)
      return
    }
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={isEdit ? 'Edit section' : 'New section'}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="sec-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="sec-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Grade level" error={errors.grade_level_id?.message}>
            <Select {...register('grade_level_id', { valueAsNumber: true })}>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Section name" error={errors.name?.message}>
            <Input placeholder="Mabini" {...register('name')} autoFocus />
          </Field>
        </div>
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
        <Field label="Adviser" hint="You can assign or change this later.">
          <Select {...register('adviser_id')}>
            <option value="">— unassigned —</option>
            {advisers.map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name} ({a.role})
              </option>
            ))}
          </Select>
        </Field>
        {submitError && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        )}
      </form>
    </Modal>
  )
}
