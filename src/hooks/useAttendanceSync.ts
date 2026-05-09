import { useCallback, useEffect, useRef, useState } from 'react'
import { flushQueue, getQueue } from '@/lib/attendance-queue'
import { useOnlineStatus } from './useOnlineStatus'

interface SyncState {
  pending: number
  syncing: boolean
  lastResult: { synced: number; duplicates: number; attempted: number } | null
  lastError: string | null
}

export function useAttendanceSync() {
  const isOnline = useOnlineStatus()
  const [state, setState] = useState<SyncState>({
    pending: 0,
    syncing: false,
    lastResult: null,
    lastError: null,
  })
  const syncing = useRef(false)

  const refresh = useCallback(async () => {
    const q = await getQueue()
    setState((s) => ({ ...s, pending: q.length }))
  }, [])

  const sync = useCallback(async () => {
    if (!isOnline || syncing.current) return
    syncing.current = true
    setState((s) => ({ ...s, syncing: true, lastError: null }))
    try {
      const result = await flushQueue()
      const q = await getQueue()
      setState({
        pending: q.length,
        syncing: false,
        lastResult: result,
        lastError: null,
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Sync failed'
      setState((s) => ({ ...s, syncing: false, lastError: msg }))
    } finally {
      syncing.current = false
    }
  }, [isOnline])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (isOnline) {
      void sync()
    }
  }, [isOnline, sync])

  return { ...state, isOnline, sync, refresh }
}
