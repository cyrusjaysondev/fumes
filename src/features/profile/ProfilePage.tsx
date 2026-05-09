import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Bell, BellOff } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Field, Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useDesktopNotifications } from '@/features/notifications/useDesktopNotifications'
import type { UserRole } from '@/types'

const profileSchema = z.object({
  full_name: z.string().min(2, 'Required'),
  phone: z.string().optional(),
})
const passwordSchema = z
  .object({
    new_password: z.string().min(8, 'Min 8 chars'),
    confirm: z.string(),
  })
  .refine((d) => d.new_password === d.confirm, {
    message: 'Passwords do not match',
    path: ['confirm'],
  })

const roleLabel: Record<UserRole, string> = {
  school_head: 'School Head',
  coordinator: 'Coordinator',
  teacher: 'Teacher',
}

export function ProfilePage() {
  const { profile, user } = useAuth()
  const desktop = useDesktopNotifications()
  const [profileMsg, setProfileMsg] = useState<string | null>(null)
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null)

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: '', phone: '' },
  })

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { new_password: '', confirm: '' },
  })

  useEffect(() => {
    if (profile) {
      profileForm.reset({
        full_name: profile.full_name,
        phone: profile.phone ?? '',
      })
    }
  }, [profile, profileForm])

  async function saveProfile(values: z.infer<typeof profileSchema>) {
    if (!profile) return
    setProfileMsg(null)
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: values.full_name,
        phone: values.phone || null,
      })
      .eq('id', profile.id)
    if (error) {
      setProfileMsg(error.message)
    } else {
      setProfileMsg('Saved.')
    }
  }

  async function changePassword(values: z.infer<typeof passwordSchema>) {
    setPasswordMsg(null)
    const { error } = await supabase.auth.updateUser({
      password: values.new_password,
    })
    if (error) {
      setPasswordMsg(error.message)
    } else {
      setPasswordMsg('Password updated.')
      passwordForm.reset()
    }
  }

  if (!profile || !user) {
    return (
      <div className="p-8 text-sm text-slate-500">Loading profile…</div>
    )
  }

  return (
    <div className="p-8 max-w-3xl">
      <PageHeader
        title="My profile"
        description="Update your name, contact details, and password."
      />

      <section className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Account</h2>
            <p className="text-sm text-slate-500">{profile.email}</p>
          </div>
          <StatusBadge
            tone={
              profile.role === 'school_head'
                ? 'blue'
                : profile.role === 'coordinator'
                  ? 'green'
                  : 'amber'
            }
          >
            {roleLabel[profile.role]}
          </StatusBadge>
        </div>

        <form
          onSubmit={profileForm.handleSubmit(saveProfile)}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field
            label="Full name"
            error={profileForm.formState.errors.full_name?.message}
          >
            <Input {...profileForm.register('full_name')} />
          </Field>
          <Field label="Phone" hint="Optional">
            <Input
              type="tel"
              placeholder="+63…"
              {...profileForm.register('phone')}
            />
          </Field>
          <div className="sm:col-span-2 flex items-center justify-end gap-2">
            {profileMsg && (
              <span className="text-sm text-slate-600">{profileMsg}</span>
            )}
            <Button
              type="submit"
              disabled={profileForm.formState.isSubmitting}
            >
              {profileForm.formState.isSubmitting ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Change password</h2>
        <form
          onSubmit={passwordForm.handleSubmit(changePassword)}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <Field
            label="New password"
            error={passwordForm.formState.errors.new_password?.message}
          >
            <Input
              type="password"
              autoComplete="new-password"
              {...passwordForm.register('new_password')}
            />
          </Field>
          <Field
            label="Confirm password"
            error={passwordForm.formState.errors.confirm?.message}
          >
            <Input
              type="password"
              autoComplete="new-password"
              {...passwordForm.register('confirm')}
            />
          </Field>
          <div className="sm:col-span-2 flex items-center justify-end gap-2">
            {passwordMsg && (
              <span className="text-sm text-slate-600">{passwordMsg}</span>
            )}
            <Button
              type="submit"
              disabled={passwordForm.formState.isSubmitting}
            >
              {passwordForm.formState.isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 mt-6">
        <h2 className="text-base font-semibold text-slate-900 mb-1">
          Desktop notifications
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Show OS-level alerts when low stock, expiring batches, or absent
          students are detected — even when the FUMES tab is in the background.
          Stored per-device.
        </p>
        {desktop.permission === 'unsupported' ? (
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Your browser does not support desktop notifications.
          </div>
        ) : desktop.permission === 'denied' ? (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Notifications are blocked. Allow them in your browser's site
            settings, then reload this page.
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {desktop.enabled ? (
                <Bell className="h-5 w-5 text-emerald-600" />
              ) : (
                <BellOff className="h-5 w-5 text-slate-400" />
              )}
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {desktop.enabled
                    ? 'Desktop notifications enabled'
                    : 'Desktop notifications off'}
                </p>
                <p className="text-xs text-slate-500">
                  Permission: {desktop.permission}
                </p>
              </div>
            </div>
            <Button
              variant={desktop.enabled ? 'secondary' : 'primary'}
              onClick={() => desktop.setEnabled(!desktop.enabled)}
            >
              {desktop.enabled ? 'Turn off' : 'Turn on'}
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
