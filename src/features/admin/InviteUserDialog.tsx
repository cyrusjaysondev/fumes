import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Copy, Check } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/types'

const schema = z.object({
  full_name: z.string().min(2, 'Required'),
  email: z.email('Invalid email'),
  role: z.enum(['school_head', 'coordinator', 'teacher']),
})

type FormValues = z.infer<typeof schema>

interface InviteUserDialogProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

interface CreatedUser {
  email: string
  temp_password: string
}

export function InviteUserDialog({ open, onClose, onCreated }: InviteUserDialogProps) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedUser | null>(null)
  const [copied, setCopied] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: '', email: '', role: 'teacher' },
  })

  function handleClose() {
    setCreated(null)
    setSubmitError(null)
    setCopied(false)
    reset()
    onClose()
  }

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const { data, error } = await supabase.rpc('admin_create_user', {
      p_email: values.email,
      p_full_name: values.full_name,
      p_role: values.role as UserRole,
    })
    if (error) {
      setSubmitError(error.message)
      return
    }
    const row = (data as Array<{ user_id: string; temp_password: string }>)[0]
    setCreated({ email: values.email, temp_password: row.temp_password })
    onCreated()
  }

  async function copyPassword() {
    if (!created) return
    await navigator.clipboard.writeText(created.temp_password)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (created) {
    return (
      <Modal
        open={open}
        onClose={handleClose}
        title="User created"
        description="Share these credentials with the user. They can change their password after first login."
        footer={
          <Button onClick={handleClose}>Done</Button>
        }
      >
        <div className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-slate-500 mb-1">Email</span>
            <code className="block text-sm bg-slate-100 rounded-lg px-3 py-2">
              {created.email}
            </code>
          </div>
          <div>
            <span className="block text-xs font-medium text-slate-500 mb-1">
              Temporary password
            </span>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-sm bg-slate-100 rounded-lg px-3 py-2 font-mono">
                {created.temp_password}
              </code>
              <Button variant="secondary" size="sm" onClick={copyPassword}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
            <p className="mt-2 text-xs text-amber-700 bg-amber-50 rounded-lg p-2">
              ⚠ This password is shown only once. Save it now.
            </p>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Invite a user"
      description="Create a new staff account. The system will generate a temporary password."
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} type="button">
            Cancel
          </Button>
          <Button
            type="submit"
            form="invite-form"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating…' : 'Create user'}
          </Button>
        </>
      }
    >
      <form id="invite-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Full name" error={errors.full_name?.message}>
          <Input autoFocus {...register('full_name')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" {...register('email')} />
        </Field>
        <Field label="Role" error={errors.role?.message}>
          <Select {...register('role')}>
            <option value="teacher">Teacher</option>
            <option value="coordinator">Coordinator</option>
            <option value="school_head">School Head</option>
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
