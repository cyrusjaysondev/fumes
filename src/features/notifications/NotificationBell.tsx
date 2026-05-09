import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useNotifications } from './useNotifications'
import { deepLinkFor, relativeTime, severityTone, typeLabel } from './notifications'
import type { Notification, NotificationSeverity } from '@/types'

const severityIcon: Record<NotificationSeverity, typeof Info> = {
  info: Info,
  warning: AlertTriangle,
  critical: AlertCircle,
}

const severityClass: Record<NotificationSeverity, string> = {
  info: 'text-blue-600',
  warning: 'text-amber-600',
  critical: 'text-red-600',
}

const tonePill: Record<NotificationSeverity, string> = {
  info: 'bg-blue-100 text-blue-700',
  warning: 'bg-amber-100 text-amber-700',
  critical: 'bg-red-100 text-red-700',
}

void severityTone // keep helper exported for the page

export function NotificationBell() {
  const { items, unreadCount, markRead, markAllRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  function handleClick(n: Notification) {
    if (!n.is_read) void markRead(n.id)
    const path = deepLinkFor(n)
    setOpen(false)
    if (path) navigate(path)
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-96 rounded-xl border border-slate-200 bg-white shadow-lg z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">
                {unreadCount} unread
              </p>
            </div>
            <button
              type="button"
              onClick={() => markAllRead()}
              disabled={unreadCount === 0}
              className="text-xs font-medium text-brand-600 hover:text-brand-700 disabled:text-slate-300"
            >
              Mark all read
            </button>
          </div>
          <ul className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {items.slice(0, 10).map((n) => {
              const Icon = severityIcon[n.severity]
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => handleClick(n)}
                    className={cn(
                      'w-full text-left px-4 py-3 hover:bg-slate-50 flex items-start gap-3 transition-colors',
                      !n.is_read && 'bg-blue-50/40',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 mt-0.5 shrink-0',
                        severityClass[n.severity],
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                            tonePill[n.severity],
                          )}
                        >
                          {typeLabel[n.type] ?? n.type}
                        </span>
                        {!n.is_read && (
                          <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                        )}
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900 truncate">
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-2">
                        {n.message}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {relativeTime(n.created_at)}
                      </p>
                    </div>
                  </button>
                </li>
              )
            })}
            {items.length === 0 && (
              <li className="px-4 py-12 text-center text-sm text-slate-400">
                You're all caught up.
              </li>
            )}
          </ul>
          <div className="border-t border-slate-100 px-4 py-2">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="text-sm text-brand-600 hover:text-brand-700"
            >
              View all →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
