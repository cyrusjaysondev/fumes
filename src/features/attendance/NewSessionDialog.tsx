import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { FeedingCycle } from '@/types'

const schema = z.object({
  cycle_id: z.string().uuid(),
  session_date: z.string(),
  meal_type: z.enum(['breakfast', 'lunch', 'snack']),
  menu: z.string().min(1, 'Required'),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onCreated: (id: string) => void
}

export function NewSessionDialog({ open, onClose, onCreated }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [cycles, setCycles] = useState<FeedingCycle[]>([])

  useEffect(() => {
    if (!open) return
    supabase
      .from('feeding_cycles')
      .select('*')
      .in('status', ['planned', 'active'])
      .order('start_date', { ascending: false })
      .then(({ data }) => setCycles(data ?? []))
  }, [open])

  const today = new Date().toISOString().slice(0, 10)
  const activeCycle = cycles.find((c) => c.status === 'active') ?? cycles[0]

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      cycle_id: activeCycle?.id ?? '',
      session_date: today,
      meal_type: 'snack',
      menu: '',
      notes: '',
    },
  })

  // re-default cycle once it loads
  useEffect(() => {
    if (activeCycle) {
      reset({
        cycle_id: activeCycle.id,
        session_date: today,
        meal_type: 'snack',
        menu: '',
        notes: '',
      })
    }
  }, [activeCycle, today, reset])

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const { data, error } = await supabase
      .from('feeding_sessions')
      .insert({
        cycle_id: values.cycle_id,
        session_date: values.session_date,
        meal_type: values.meal_type,
        menu: values.menu,
        notes: values.notes || null,
      })
      .select('id')
      .single()
    if (error) {
      const msg =
        error.code === '23505'
          ? 'A session for this date and meal already exists in this cycle.'
          : error.message
      setSubmitError(msg)
      return
    }
    reset()
    onCreated(data!.id)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New feeding session"
      description="One session per cycle, date, and meal type."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="ns-form" disabled={isSubmitting || cycles.length === 0}>
            {isSubmitting ? 'Saving…' : 'Create session'}
          </Button>
        </>
      }
    >
      <form id="ns-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        {cycles.length === 0 && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
            No active cycles. Ask your coordinator to create one in
            <code className="mx-1 rounded bg-amber-100 px-1">/admin/feeding-cycles</code>.
          </div>
        )}
        <Field label="Cycle" error={errors.cycle_id?.message}>
          <Select {...register('cycle_id')}>
            {cycles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.status})
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" error={errors.session_date?.message}>
            <Input type="date" {...register('session_date')} />
          </Field>
          <Field label="Meal type" error={errors.meal_type?.message}>
            <Select {...register('meal_type')}>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snack">Snack</option>
            </Select>
          </Field>
        </div>
        <Field label="Menu" error={errors.menu?.message}>
          <Input placeholder="Arroz caldo with malunggay" {...register('menu')} />
        </Field>
        <Field label="Notes" hint="Optional">
          <Input {...register('notes')} />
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
