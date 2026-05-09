import { get, set } from 'idb-keyval'
import { supabase } from './supabase'
import type { Json } from '@/types'

const KEY = 'fumes:attendance-queue:v1'

export interface QueuedAttendance {
  client_logged_id: string
  session_id: string
  student_id: string
  logged_at: string
}

export async function getQueue(): Promise<QueuedAttendance[]> {
  const v = await get<QueuedAttendance[]>(KEY)
  return v ?? []
}

export async function enqueue(item: QueuedAttendance): Promise<void> {
  const q = await getQueue()
  q.push(item)
  await set(KEY, q)
}

export async function removeSynced(syncedIds: string[]): Promise<void> {
  const ids = new Set(syncedIds)
  const q = await getQueue()
  await set(
    KEY,
    q.filter((it) => !ids.has(it.client_logged_id)),
  )
}

export async function clearQueue(): Promise<void> {
  await set(KEY, [])
}

/**
 * Push everything in the local queue to Supabase via the sync_attendance RPC.
 * Server-side ON CONFLICT DO NOTHING handles duplicates idempotently.
 */
export async function flushQueue(): Promise<{
  synced: number
  duplicates: number
  attempted: number
}> {
  const q = await getQueue()
  if (q.length === 0) return { synced: 0, duplicates: 0, attempted: 0 }

  const { data, error } = await supabase.rpc('sync_attendance', {
    p_records: q as unknown as Json,
  })
  if (error) throw error
  // RPC returns table(inserted int, duplicates int) — rows shape:
  const result = (data as Array<{ inserted: number; duplicates: number }>)[0]

  // Remove all attempted entries — duplicates stay rejected on the server, so
  // they do not need to remain queued.
  await removeSynced(q.map((it) => it.client_logged_id))

  return {
    synced: result?.inserted ?? 0,
    duplicates: result?.duplicates ?? 0,
    attempted: q.length,
  }
}
