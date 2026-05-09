import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Notification } from '@/types'
import { useAuth } from '@/features/auth/AuthContext'
import { useDesktopNotifications } from './useDesktopNotifications'
import { deepLinkFor, typeLabel } from './notifications'

const PAGE_SIZE = 50

export function useNotifications() {
  const { user } = useAuth()
  const desktop = useDesktopNotifications()
  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const channelRef = useRef<RealtimeChannel | null>(null)
  const desktopRef = useRef(desktop)
  desktopRef.current = desktop

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE)
    if (error) setError(error.message)
    else setItems(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!user) return
    void refresh()

    // Realtime: listen for inserts/updates relevant to this user.
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          const row = payload.new as Notification
          if (row.user_id && row.user_id !== user.id) return
          setItems((prev) => [row, ...prev].slice(0, PAGE_SIZE))

          // Surface OS-level notification if user has opted in
          const link = deepLinkFor(row)
          desktopRef.current.notify(
            `${typeLabel[row.type] ?? row.type}: ${row.title}`,
            {
              body: row.message,
              tag: row.id,
              url: link ?? undefined,
            },
          )
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications' },
        (payload) => {
          const row = payload.new as Notification
          setItems((prev) => prev.map((n) => (n.id === row.id ? row : n)))
        },
      )
      .subscribe()

    channelRef.current = channel
    return () => {
      channel.unsubscribe()
      channelRef.current = null
    }
  }, [user, refresh])

  const markRead = useCallback(async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    )
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  }, [])

  const markAllRead = useCallback(async () => {
    if (!user) return
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .eq('is_read', false)
  }, [user])

  const unreadCount = useMemo(
    () => items.filter((n) => !n.is_read).length,
    [items],
  )

  return { items, unreadCount, loading, error, refresh, markRead, markAllRead }
}
