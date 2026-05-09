import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCheck,
  AlertCircle,
  AlertTriangle,
  Info,
  Play,
  Megaphone,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { useAuth } from '@/features/auth/AuthContext'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/cn'
import { useNotifications } from './useNotifications'
import { deepLinkFor, relativeTime, typeLabel } from './notifications'
import { BroadcastDialog } from './BroadcastDialog'
import type { Notification, NotificationSeverity } from '@/types'

const sevIcon: Record<NotificationSeverity, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  critical: AlertCircle,
}

const sevClass: Record<NotificationSeverity, string> = {
  info: 'text-blue-600',
  warning: 'text-amber-600',
  critical: 'text-red-600',
}

export function NotificationsPage() {
  const { profile } = useAuth()
  const { items, unreadCount, markRead, markAllRead, refresh } =
    useNotifications()
  const navigate = useNavigate()
  const canRunChecks = profile?.role === 'school_head' || profile?.role === 'coordinator'
  const canBroadcast = profile?.role === 'school_head'

  const [typeFilter, setTypeFilter] = useState<string>('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [running, setRunning] = useState<'absence' | 'expiry' | null>(null)
  const [runResult, setRunResult] = useState<string | null>(null)
  const [broadcastOpen, setBroadcastOpen] = useState(false)

  const filtered = useMemo(
    () =>
      items.filter((n) => {
        if (typeFilter && n.type !== typeFilter) return false
        if (unreadOnly && n.is_read) return false
        return true
      }),
    [items, typeFilter, unreadOnly],
  )

  const types = Array.from(new Set(items.map((n) => n.type)))

  function handleClick(n: Notification) {
    if (!n.is_read) void markRead(n.id)
    const path = deepLinkFor(n)
    if (path) navigate(path)
  }

  async function runAbsenceCheck() {
    setRunning('absence')
    setRunResult(null)
    const { data, error } = await supabase.rpc('run_absence_check', {
      p_threshold: 3,
    })
    setRunning(null)
    if (error) {
      setRunResult(error.message)
    } else {
      const r = (data as Array<{ notified: number; students: number }>)[0]
      setRunResult(
        `Absence check: ${r.notified} new notification${r.notified === 1 ? '' : 's'} for ${r.students} flagged student${r.students === 1 ? '' : 's'}.`,
      )
      void refresh()
    }
  }

  async function runExpiryCheck() {
    setRunning('expiry')
    setRunResult(null)
    const { data, error } = await supabase.rpc('run_expiry_check', {
      p_days: 7,
    })
    setRunning(null)
    if (error) {
      setRunResult(error.message)
    } else {
      const r = (data as Array<{ notified: number; batches: number }>)[0]
      setRunResult(
        `Expiry check: ${r.notified} new notification${r.notified === 1 ? '' : 's'} for ${r.batches} batch${r.batches === 1 ? '' : 'es'}.`,
      )
      void refresh()
    }
  }

  return (
    <div className="p-8 max-w-4xl">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread of ${items.length} total. Daily checks run automatically at 06:00 PHT.`}
        actions={
          <>
            {canBroadcast && (
              <Button onClick={() => setBroadcastOpen(true)}>
                <Megaphone className="h-4 w-4" />
                Post announcement
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => markAllRead()}
              disabled={unreadCount === 0}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          </>
        }
      />

      {canRunChecks && (
        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-2">
            Run checks now
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Trigger the daily jobs immediately for testing or end-of-week reviews.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={runAbsenceCheck}
              disabled={running !== null}
            >
              <Play className="h-4 w-4" />
              {running === 'absence' ? 'Running…' : 'Consecutive absences'}
            </Button>
            <Button
              variant="secondary"
              onClick={runExpiryCheck}
              disabled={running !== null}
            >
              <Play className="h-4 w-4" />
              {running === 'expiry' ? 'Running…' : 'Expiring stock'}
            </Button>
            {runResult && (
              <span className="text-sm text-slate-700 bg-slate-100 rounded-md px-2 py-1">
                {runResult}
              </span>
            )}
          </div>
        </section>
      )}

      <div className="mb-4 flex items-center gap-2">
        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="max-w-xs"
        >
          <option value="">All types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {typeLabel[t] ?? t}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          Unread only
        </label>
        <p className="text-xs text-slate-500 ml-auto">{filtered.length} shown</p>
      </div>

      <ul className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
        {filtered.map((n) => {
          const Icon = sevIcon[n.severity]
          return (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => handleClick(n)}
                className={cn(
                  'w-full text-left px-5 py-4 hover:bg-slate-50 flex items-start gap-3',
                  !n.is_read && 'bg-blue-50/30',
                )}
              >
                <Icon className={cn('h-5 w-5 mt-0.5 shrink-0', sevClass[n.severity])} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-slate-900 truncate">
                      {n.title}
                    </p>
                    <StatusBadge tone={n.severity === 'critical' ? 'red' : n.severity === 'warning' ? 'amber' : 'blue'}>
                      {typeLabel[n.type] ?? n.type}
                    </StatusBadge>
                    {!n.is_read && (
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand-600" />
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                    <span>{relativeTime(n.created_at)}</span>
                    {deepLinkFor(n) && <span>· tap to open</span>}
                  </div>
                </div>
              </button>
            </li>
          )
        })}
        {filtered.length === 0 && (
          <li className="px-5 py-12 text-center text-sm text-slate-400">
            {items.length === 0
              ? "Nothing here yet — you're all caught up."
              : 'No notifications match your filters.'}
          </li>
        )}
      </ul>

      <BroadcastDialog
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        onPosted={() => void refresh()}
      />
    </div>
  )
}
