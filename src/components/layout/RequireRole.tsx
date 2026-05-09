import type { ReactNode } from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import type { UserRole } from '@/types'

export function RequireRole({
  roles,
  children,
}: {
  roles: UserRole[]
  children: ReactNode
}) {
  const { profile, loading } = useAuth()
  if (loading) {
    return (
      <div className="p-8 text-sm text-slate-500">Loading…</div>
    )
  }
  if (!profile || !roles.includes(profile.role)) {
    return (
      <div className="p-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Access denied
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            This page is only available to {roles.map((r) => r.replace('_', ' ')).join(', ')}.
          </p>
        </div>
      </div>
    )
  }
  return <>{children}</>
}
