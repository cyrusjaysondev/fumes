import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { GradeLevel, Section } from '@/types'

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
  guardian_name: z.string().optional(),
  guardian_contact: z.string().optional(),
  address: z.string().optional(),
  is_4ps_beneficiary: z.boolean().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onCreated: (id: string) => void
}

export function NewStudentDialog({ open, onClose, onCreated }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])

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
  }, [open])

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      lrn: '',
      first_name: '',
      middle_name: '',
      last_name: '',
      suffix: '',
      birthdate: '',
      sex: 'male',
      section_id: '',
      guardian_name: '',
      guardian_contact: '',
      address: '',
      is_4ps_beneficiary: false,
    },
  })

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const { data, error } = await supabase
      .from('students')
      .insert({
        lrn: values.lrn,
        first_name: values.first_name,
        middle_name: values.middle_name || null,
        last_name: values.last_name,
        suffix: values.suffix || null,
        birthdate: values.birthdate,
        sex: values.sex,
        section_id: values.section_id || null,
        guardian_name: values.guardian_name || null,
        guardian_contact: values.guardian_contact || null,
        address: values.address || null,
        is_4ps_beneficiary: values.is_4ps_beneficiary ?? false,
        qr_code: '', // overwritten by set_student_qr_code BEFORE INSERT trigger
      })
      .select('id')
      .single()
    if (error) {
      const msg =
        error.code === '23505' && error.message.includes('lrn')
          ? 'A student with this LRN is already enrolled.'
          : error.message
      setSubmitError(msg)
      return
    }
    reset()
    onCreated(data!.id)
  }

  function handleClose() {
    reset()
    setSubmitError(null)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Enroll a beneficiary"
      description="LRN, name, birthdate, and sex are required. Other fields can be added later."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" form="new-student-form" disabled={isSubmitting}>
            {isSubmitting ? 'Enrolling…' : 'Enroll'}
          </Button>
        </>
      }
    >
      <form
        id="new-student-form"
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-3 max-h-[60vh] overflow-y-auto pr-1"
      >
        <Field label="LRN (12 digits)" error={errors.lrn?.message}>
          <Input
            inputMode="numeric"
            maxLength={12}
            autoFocus
            {...register('lrn')}
          />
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
        <Field label="Guardian name" hint="Parent or legal guardian">
          <Input {...register('guardian_name')} />
        </Field>
        <Field label="Guardian contact">
          <Input type="tel" placeholder="+63…" {...register('guardian_contact')} />
        </Field>
        <Field label="Address">
          <Input {...register('address')} />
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
