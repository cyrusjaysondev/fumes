import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { NotificationSeverity } from '@/types'

const schema = z.object({
  title: z.string().min(2, 'Required'),
  message: z.string().min(2, 'Required'),
  severity: z.enum(['info', 'warning', 'critical']),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onPosted: () => void
}

export function BroadcastDialog({ open, onClose, onPosted }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', message: '', severity: 'info' as NotificationSeverity },
  })

  useEffect(() => {
    if (open) {
      reset({ title: '', message: '', severity: 'info' })
      setSubmitError(null)
    }
  }, [open, reset])

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const { error } = await supabase.from('notifications').insert({
      user_id: null, // null = broadcast to everyone
      type: 'broadcast',
      title: values.title,
      message: values.message,
      severity: values.severity as NotificationSeverity,
    })
    if (error) {
      setSubmitError(error.message)
      return
    }
    onPosted()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Post announcement"
      description="Visible to every active staff member in their notification bell."
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="bcast-form" disabled={isSubmitting}>
            {isSubmitting ? 'Posting…' : 'Post announcement'}
          </Button>
        </>
      }
    >
      <form id="bcast-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <Field label="Title" error={errors.title?.message}>
          <Input
            autoFocus
            placeholder="Half-day on Friday"
            {...register('title')}
          />
        </Field>
        <Field label="Message" error={errors.message?.message}>
          <Input
            placeholder="No feeding session — release at 12:00."
            {...register('message')}
          />
        </Field>
        <Field label="Severity" error={errors.severity?.message}>
          <Select {...register('severity')}>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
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
