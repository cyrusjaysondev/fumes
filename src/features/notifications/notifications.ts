import type { Notification, NotificationSeverity } from '@/types'

export type NotificationType =
  | 'low_stock'
  | 'expiring_stock'
  | 'consecutive_absence'
  | 'broadcast'
  | string

export const typeLabel: Record<string, string> = {
  low_stock: 'Low stock',
  expiring_stock: 'Expiring stock',
  consecutive_absence: 'Consecutive absence',
  broadcast: 'Announcement',
}

export const severityTone: Record<
  NotificationSeverity,
  'green' | 'amber' | 'red' | 'blue' | 'slate'
> = {
  info: 'blue',
  warning: 'amber',
  critical: 'red',
}

/**
 * Map a notification's reference into a router path the bell + page can deep-link to.
 */
export function deepLinkFor(n: Notification): string | null {
  if (!n.reference_id) return null
  switch (n.reference_type) {
    case 'inventory_item':
      return `/inventory/${n.reference_id}`
    case 'student':
      return `/students/${n.reference_id}`
    case 'feeding_session':
      return `/attendance/${n.reference_id}`
    default:
      return null
  }
}

export function relativeTime(iso: string): string {
  const now = Date.now()
  const then = new Date(iso).getTime()
  const diff = Math.max(0, now - then)
  const m = Math.floor(diff / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(iso).toLocaleDateString()
}
