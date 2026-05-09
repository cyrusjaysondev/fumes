import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { FeedingSession } from '@/types'

const schema = z.object({
  session_date: z.string(),
  meal_type: z.enum(['breakfast', 'lunch', 'snack']),
  menu: z.string().min(1, 'Required'),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  session: FeedingSession | null
}

export function EditSessionDialog({ open, onClose, onSaved, session }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      session_date: '',
      meal_type: 'snack',
      menu: '',
      notes: '',
    },
  })

  useEffect(() => {
    if (open && session) {
      reset({
        session_date: session.session_date,
        meal_type: session.meal_type,
        menu: session.menu,
        notes: session.notes ?? '',
      })
      setSubmitError(null)
    }
  }, [open, session, reset])

  if (!session) return null

  async function onSubmit(values: FormValues) {
    if (!session) return
    setSubmitError(null)
    const { error } = await supabase
      .from('feeding_sessions')
      .update({
        session_date: values.session_date,
        meal_type: values.meal_type,
        menu: values.menu,
        notes: values.notes || null,
      })
      .eq('id', session.id)
    if (error) {
      const msg =
        error.code === '23505'
          ? 'Another session for the same cycle, date, and meal already exists.'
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
      title="Edit feeding session"
      description="Date, meal, menu, and notes can be amended at any time."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-session-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="edit-session-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" error={errors.session_date?.message}>
            <Input type="date" {...register('session_date')} />
          </Field>
          <Field label="Meal" error={errors.meal_type?.message}>
            <Select {...register('meal_type')}>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snack">Snack</option>
            </Select>
          </Field>
        </div>
        <Field label="Menu" error={errors.menu?.message}>
          <Input autoFocus {...register('menu')} />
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
