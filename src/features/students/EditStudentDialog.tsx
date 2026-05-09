import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { GradeLevel, Section, Student, StudentStatus } from '@/types'

const schema = z.object({
  lrn: z.string().regex(/^\d{12}$/, 'LRN must be 12 digits'),
  first_name: z.string().min(1, 'Required'),
  middle_name: z.string().optional(),
  last_name: z.string().min(1, 'Required'),
  suffix: z.string().optional(),
  birthdate: z.string().refine((v) => new Date(v) <= new Date(), {
    message: 'Birthdate cannot be in the future',
  }),
  sex: z.enum(['male', 'female']),
  section_id: z.string().uuid().or(z.literal('')).optional(),
  status: z.enum(['active', 'graduated', 'transferred', 'dropped']),
  guardian_name: z.string().optional(),
  guardian_contact: z.string().optional(),
  address: z.string().optional(),
  is_4ps_beneficiary: z.boolean().optional(),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  student: Student
}

export function EditStudentDialog({ open, onClose, onSaved, student }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(student),
  })

  useEffect(() => {
    if (!open) return
    Promise.all([
      supabase
        .from('sections')
        .select('*')
        .order('grade_level_id')
        .order('name'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ]).then(([s, g]) => {
      if (s.data) setSections(s.data)
      if (g.data) setGrades(g.data)
    })
    reset(toFormValues(student))
    setSubmitError(null)
  }, [open, student, reset])

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const { error } = await supabase
      .from('students')
      .update({
        lrn: values.lrn,
        first_name: values.first_name,
        middle_name: values.middle_name || null,
        last_name: values.last_name,
        suffix: values.suffix || null,
        birthdate: values.birthdate,
        sex: values.sex,
        section_id: values.section_id || null,
        status: values.status as StudentStatus,
        guardian_name: values.guardian_name || null,
        guardian_contact: values.guardian_contact || null,
        address: values.address || null,
        is_4ps_beneficiary: values.is_4ps_beneficiary ?? false,
        notes: values.notes || null,
      })
      .eq('id', student.id)
    if (error) {
      const msg =
        error.code === '23505' && error.message.includes('lrn')
          ? 'Another student already uses this LRN.'
          : error.message
      setSubmitError(msg)
      return
    }
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit student"
      description="Changes here are audited and update the section view immediately."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-student-form"
            disabled={isSubmitting || !isDirty}
          >
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form
        id="edit-student-form"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-3 max-h-[60vh] overflow-y-auto pr-1"
      >
        <Field label="LRN (12 digits)" error={errors.lrn?.message}>
          <Input inputMode="numeric" maxLength={12} {...register('lrn')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={errors.first_name?.message}>
            <Input {...register('first_name')} />
          </Field>
          <Field label="Last name" error={errors.last_name?.message}>
            <Input {...register('last_name')} />
          </Field>
          <Field label="Middle name" hint="Optional">
            <Input {...register('middle_name')} />
          </Field>
          <Field label="Suffix" hint="Jr., III…">
            <Input {...register('suffix')} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Birthdate" error={errors.birthdate?.message}>
            <Input type="date" {...register('birthdate')} />
          </Field>
          <Field label="Sex" error={errors.sex?.message}>
            <Select {...register('sex')}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Section">
            <Select {...register('section_id')}>
              <option value="">— unassigned —</option>
              {sections.map((s) => {
                const g = grades.find((x) => x.id === s.grade_level_id)
                return (
                  <option key={s.id} value={s.id}>
                    {g?.name} — {s.name}
                  </option>
                )
              })}
            </Select>
          </Field>
          <Field label="Enrollment status" error={errors.status?.message}>
            <Select {...register('status')}>
              <option value="active">Active</option>
              <option value="graduated">Graduated</option>
              <option value="transferred">Transferred</option>
              <option value="dropped">Dropped</option>
            </Select>
          </Field>
        </div>
        <Field label="Guardian name">
          <Input {...register('guardian_name')} />
        </Field>
        <Field label="Guardian contact">
          <Input type="tel" {...register('guardian_contact')} />
        </Field>
        <Field label="Address">
          <Input {...register('address')} />
        </Field>
        <Field label="Notes" hint="Optional">
          <Input {...register('notes')} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('is_4ps_beneficiary')} />
          4Ps beneficiary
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

function toFormValues(s: Student): FormValues {
  return {
    lrn: s.lrn,
    first_name: s.first_name,
    middle_name: s.middle_name ?? '',
    last_name: s.last_name,
    suffix: s.suffix ?? '',
    birthdate: s.birthdate,
    sex: s.sex,
    section_id: s.section_id ?? '',
    status: s.status,
    guardian_name: s.guardian_name ?? '',
    guardian_contact: s.guardian_contact ?? '',
    address: s.address ?? '',
    is_4ps_beneficiary: s.is_4ps_beneficiary,
    notes: s.notes ?? '',
  }
}
