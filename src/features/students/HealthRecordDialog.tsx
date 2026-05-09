import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import {
  ageInMonths,
  classifyNutritionalStatus,
  computeBmi,
  nutritionalStatusLabel,
  nutritionalStatusTone,
} from '@/lib/bmi'
import type { HealthRecord, Student } from '@/types'

const schema = z.object({
  measurement_date: z.string(),
  height_cm: z.number().positive().max(249),
  weight_kg: z.number().positive().max(199),
  assessment_phase: z.enum(['pre_feeding', 'mid_feeding', 'post_feeding']),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  student: Pick<Student, 'id' | 'birthdate' | 'sex'>
  /** When provided, the dialog edits this record instead of creating a new one. */
  editing?: HealthRecord | null
}

export function HealthRecordDialog({
  open,
  onClose,
  onSaved,
  student,
  editing = null,
}: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const isEdit = editing !== null

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      measurement_date: today,
      height_cm: 0,
      weight_kg: 0,
      assessment_phase: 'pre_feeding',
      notes: '',
    },
  })

  useEffect(() => {
    if (!open) return
    setSubmitError(null)
    if (editing) {
      reset({
        measurement_date: editing.measurement_date,
        height_cm: Number(editing.height_cm),
        weight_kg: Number(editing.weight_kg),
        assessment_phase: editing.assessment_phase,
        notes: editing.notes ?? '',
      })
    } else {
      reset({
        measurement_date: today,
        height_cm: 0,
        weight_kg: 0,
        assessment_phase: 'pre_feeding',
        notes: '',
      })
    }
  }, [open, editing, today, reset])

  const heightCm = watch('height_cm')
  const weightKg = watch('weight_kg')
  const date = watch('measurement_date')
  const bmi = computeBmi(Number(heightCm), Number(weightKg))
  const months = student.birthdate ? ageInMonths(student.birthdate, new Date(date)) : 0
  const previewStatus =
    bmi != null ? classifyNutritionalStatus(months, student.sex, bmi) : null

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    if (isEdit && editing) {
      const { error } = await supabase
        .from('health_records')
        .update({
          measurement_date: values.measurement_date,
          height_cm: values.height_cm,
          weight_kg: values.weight_kg,
          assessment_phase: values.assessment_phase,
          notes: values.notes || null,
        })
        .eq('id', editing.id)
      if (error) {
        setSubmitError(error.message)
        return
      }
    } else {
      const { error } = await supabase.from('health_records').insert({
        student_id: student.id,
        measurement_date: values.measurement_date,
        height_cm: values.height_cm,
        weight_kg: values.weight_kg,
        assessment_phase: values.assessment_phase,
        notes: values.notes || null,
        // server trigger fills age_in_months + nutritional_status on insert
      } as never)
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
      title={isEdit ? 'Edit health record' : 'New health record'}
      description={
        isEdit
          ? 'BMI is recomputed automatically. Nutritional status is locked to the original classification on edit.'
          : 'BMI and nutritional status are computed automatically.'
      }
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="hr-form" disabled={isSubmitting}>
            {isSubmitting
              ? 'Saving…'
              : isEdit
                ? 'Save changes'
                : 'Save record'}
          </Button>
        </>
      }
    >
      <form id="hr-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Measurement date" error={errors.measurement_date?.message}>
            <Input type="date" {...register('measurement_date')} max={today} />
          </Field>
          <Field label="Phase" error={errors.assessment_phase?.message}>
            <Select {...register('assessment_phase')}>
              <option value="pre_feeding">Pre-feeding (baseline)</option>
              <option value="mid_feeding">Mid-feeding</option>
              <option value="post_feeding">Post-feeding (endline)</option>
            </Select>
          </Field>
          <Field label="Height (cm)" error={errors.height_cm?.message}>
            <Input
              type="number"
              step="0.1"
              inputMode="decimal"
              {...register('height_cm', { valueAsNumber: true })}
            />
          </Field>
          <Field label="Weight (kg)" error={errors.weight_kg?.message}>
            <Input
              type="number"
              step="0.1"
              inputMode="decimal"
              {...register('weight_kg', { valueAsNumber: true })}
            />
          </Field>
        </div>
        <Field label="Notes" hint="Optional clinical observations">
          <Input {...register('notes')} />
        </Field>

        <div className="rounded-lg bg-slate-50 px-4 py-3 flex items-center justify-between text-sm">
          <div>
            <p className="text-slate-500">BMI</p>
            <p className="text-lg font-semibold text-slate-900">
              {bmi != null ? bmi.toFixed(2) : '—'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-slate-500">Predicted status</p>
            {previewStatus ? (
              <StatusBadge tone={nutritionalStatusTone[previewStatus]}>
                {nutritionalStatusLabel[previewStatus]}
              </StatusBadge>
            ) : (
              <span className="text-slate-400">—</span>
            )}
          </div>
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
