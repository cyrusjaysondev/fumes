import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// In-memory store mirroring idb-keyval's API for the tests
const store = new Map<string, unknown>()

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (k: string) => store.get(k)),
  set: vi.fn(async (k: string, v: unknown) => {
    store.set(k, v)
  }),
}))

const rpcMock = vi.fn()
vi.mock('./supabase', () => ({
  supabase: {
    rpc: (name: string, args: unknown) => rpcMock(name, args),
  },
}))

// Import AFTER mocks are registered.
import {
  clearQueue,
  enqueue,
  flushQueue,
  getQueue,
  removeSynced,
  type QueuedAttendance,
} from './attendance-queue'

const sample = (id: string): QueuedAttendance => ({
  client_logged_id: id,
  session_id: 'session-1',
  student_id: `student-${id}`,
  logged_at: '2026-05-09T01:23:45Z',
})

beforeEach(() => {
  store.clear()
  rpcMock.mockReset()
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('attendance-queue', () => {
  it('starts empty when nothing has been queued', async () => {
    expect(await getQueue()).toEqual([])
  })

  it('enqueue → getQueue round-trips entries in FIFO order', async () => {
    await enqueue(sample('a'))
    await enqueue(sample('b'))
    const q = await getQueue()
    expect(q.map((x) => x.client_logged_id)).toEqual(['a', 'b'])
  })

  it('removeSynced drops only the requested IDs', async () => {
    await enqueue(sample('a'))
    await enqueue(sample('b'))
    await enqueue(sample('c'))
    await removeSynced(['a', 'c'])
    const remaining = await getQueue()
    expect(remaining.map((x) => x.client_logged_id)).toEqual(['b'])
  })

  it('clearQueue empties the store', async () => {
    await enqueue(sample('a'))
    await clearQueue()
    expect(await getQueue()).toEqual([])
  })

  it('flushQueue is a no-op when nothing is queued', async () => {
    const result = await flushQueue()
    expect(result).toEqual({ synced: 0, duplicates: 0, attempted: 0 })
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('flushQueue posts the batch and clears every attempted entry', async () => {
    await enqueue(sample('a'))
    await enqueue(sample('b'))
    rpcMock.mockResolvedValueOnce({
      data: [{ inserted: 1, duplicates: 1 }],
      error: null,
    })

    const result = await flushQueue()

    expect(rpcMock).toHaveBeenCalledTimes(1)
    expect(rpcMock).toHaveBeenCalledWith('sync_attendance', expect.objectContaining({
      p_records: expect.arrayContaining([
        expect.objectContaining({ client_logged_id: 'a' }),
        expect.objectContaining({ client_logged_id: 'b' }),
      ]),
    }))
    expect(result).toEqual({ synced: 1, duplicates: 1, attempted: 2 })
    // Both attempted entries are removed even though one was a duplicate —
    // the server already has it; queueing it again would just retry forever.
    expect(await getQueue()).toEqual([])
  })

  it('flushQueue propagates server errors and leaves the queue untouched', async () => {
    await enqueue(sample('a'))
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { message: 'rls violation' },
    })
    await expect(flushQueue()).rejects.toMatchObject({ message: 'rls violation' })
    expect(await getQueue()).toHaveLength(1)
  })
})
