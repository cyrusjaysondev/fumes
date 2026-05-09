import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'fumes:desktop-notifications'

export type DesktopPermission = 'default' | 'granted' | 'denied' | 'unsupported'

function readEnabled(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(STORAGE_KEY) === 'on'
}

function readPermission(): DesktopPermission {
  if (typeof window === 'undefined' || !('Notification' in window))
    return 'unsupported'
  return Notification.permission as DesktopPermission
}

/**
 * Wraps the browser Notification API with a localStorage opt-in.
 *
 * Note: this is *desktop* notifications via the foreground Notification API,
 * not full Web Push. For the FUMES capstone scope, that's sufficient — the
 * client only needs to surface OS-level alerts while a session tab is open.
 * True Web Push would require VAPID keys + an Edge Function dispatcher;
 * easy to swap in later by replacing the `notify()` body with a service-worker
 * `showNotification()` call.
 */
export function useDesktopNotifications() {
  const [enabled, setEnabledState] = useState<boolean>(() => readEnabled())
  const [permission, setPermission] = useState<DesktopPermission>(() =>
    readPermission(),
  )

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === STORAGE_KEY) setEnabledState(readEnabled())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setEnabled = useCallback(
    async (next: boolean) => {
      if (next && permission !== 'granted') {
        if (permission === 'unsupported') return
        const result = await Notification.requestPermission()
        setPermission(result as DesktopPermission)
        if (result !== 'granted') {
          window.localStorage.setItem(STORAGE_KEY, 'off')
          setEnabledState(false)
          return
        }
      }
      window.localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
      setEnabledState(next)
    },
    [permission],
  )

  const notify = useCallback(
    (title: string, options?: NotificationOptions & { url?: string }) => {
      if (!enabled || permission !== 'granted') return
      try {
        const n = new Notification(title, {
          body: options?.body,
          icon: options?.icon ?? '/favicon.svg',
          tag: options?.tag,
        })
        if (options?.url) {
          n.onclick = () => {
            window.focus()
            window.location.assign(options.url!)
            n.close()
          }
        }
      } catch {
        /* ignore Notification errors (e.g. private mode) */
      }
    },
    [enabled, permission],
  )

  return { enabled, setEnabled, permission, notify }
}
