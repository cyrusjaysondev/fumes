import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ScanLine,
  Boxes,
  Pencil,
  Trash2,
  X as XIcon,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { RecordConsumptionDialog } from '@/features/inventory/RecordConsumptionDialog'
import { EditSessionDialog } from './EditSessionDialog'
import type { FeedingSession } from '@/types'

interface Attendee {
  id: string
  logged_at: string
  sync_source: 'online' | 'offline_synced'
  student_id: string
  lrn: string
  first_name: string
  middle_name: string | null
  last_name: string
  grade_level_name: string | null
  section_name: string | null
}

interface SessionInfo extends FeedingSession {}

interface ConsumedRow {
  id: string
  item_id: string
  quantity_used: number
  item_name: string
  unit: string
}

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const canManage =
    profile && (profile.role === 'school_head' || profile.role === 'coordinator')

  const [session, setSession] = useState<SessionInfo | null>(null)
  const [attendees, setAttendees] = useState<Attendee[]>([])
  const [consumed, setConsumed] = useState<ConsumedRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [consumeOpen, setConsumeOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const [s, a, c] = await Promise.all([
      supabase.from('feeding_sessions').select('*').eq('id', id).single(),
      supabase
        .from('attendance_records')
        .select(
          `id, logged_at, sync_source, student_id,
           students (lrn, first_name, middle_name, last_name,
             sections ( name, grade_levels ( name ) ))`,
        )
        .eq('session_id', id)
        .order('logged_at', { ascending: true }),
      supabase
        .from('session_consumption')
        .select('id, item_id, quantity_used, inventory_items(name, unit)')
        .eq('session_id', id),
    ])
    if (s.error) {
      setError(s.error.message)
      setLoading(false)
      return
    }
    setSession(s.data as SessionInfo)
    setConsumed(
      (c.data ?? []).map((row) => {
        const item = row.inventory_items as unknown as {
          name: string
          unit: string
        } | null
        return {
          id: row.id,
          item_id: row.item_id,
          quantity_used: row.quantity_used,
          item_name: item?.name ?? '—',
          unit: item?.unit ?? '',
        }
      }),
    )
    setAttendees(
      (a.data ?? []).map((row) => {
        const stu = row.students as unknown as {
          lrn: string
          first_name: string
          middle_name: string | null
          last_name: string
          sections: { name: string; grade_levels: { name: string } } | null
        }
        return {
          id: row.id,
          logged_at: row.logged_at,
          sync_source: row.sync_source,
          student_id: row.student_id,
          lrn: stu.lrn,
          first_name: stu.first_name,
          middle_name: stu.middle_name,
          last_name: stu.last_name,
          section_name: stu.sections?.name ?? null,
          grade_level_name: stu.sections?.grade_levels?.name ?? null,
        }
      }),
    )
    setLoading(false)
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function removeAttendee(a: Attendee) {
    if (
      !confirm(
        `Remove ${a.first_name} ${a.last_name} from this session?`,
      )
    ) {
      return
    }
    setBusy(a.id)
    const { error } = await supabase
      .from('attendance_records')
      .delete()
      .eq('id', a.id)
    setBusy(null)
    if (error) alert(error.message)
    else refresh()
  }

  async function deleteSession() {
    if (!session) return
    if (
      !confirm(
        `Delete this entire session? All ${attendees.length} attendance records and any recorded consumption will be removed.`,
      )
    ) {
      return
    }
    const { error } = await supabase
      .from('feeding_sessions')
      .delete()
      .eq('id', session.id)
    if (error) alert(error.message)
    else navigate('/attendance')
  }

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading…</div>
  }
  if (!session) {
    return (
      <div className="p-8">
        <p className="text-sm text-slate-500">{error ?? 'Session not found.'}</p>
        <Link
          to="/attendance"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to attendance
        </Link>
      </div>
    )
  }

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to="/attendance"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <PageHeader
        title={`${session.meal_type.charAt(0).toUpperCase()}${session.meal_type.slice(1)} · ${session.session_date}`}
        description={session.menu + (session.notes ? ` — ${session.notes}` : '')}
        actions={
          <>
            {canManage && (
              <>
                <Button variant="ghost" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                <Button variant="ghost" onClick={deleteSession}>
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
                <Button variant="secondary" onClick={() => setConsumeOpen(true)}>
                  <Boxes className="h-4 w-4" />
                  Record consumption
                </Button>
              </>
            )}
            <Link to={`/attendance/${session.id}/scan`}>
              <Button>
                <ScanLine className="h-4 w-4" />
                Open scanner
              </Button>
            </Link>
          </>
        }
      />

      {consumed.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white mb-6">
          <div className="px-5 py-3 border-b border-slate-100">
            <h2 className="text-sm font-medium text-slate-700">
              Items consumed{' '}
              <span className="text-slate-400 font-normal">({consumed.length})</span>
            </h2>
          </div>
          <ul className="divide-y divide-slate-100">
            {consumed.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between px-5 py-2 text-sm"
              >
                <span className="text-slate-700">{c.item_name}</span>
                <span className="font-medium text-slate-900">
                  {c.quantity_used} {c.unit}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-medium text-slate-700">
            Attendees{' '}
            <span className="text-slate-400 font-normal">
              ({attendees.length})
            </span>
          </h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Logged</th>
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium">Source</th>
              {canManage && <th className="px-4 py-3 font-medium text-right"></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attendees.map((a, i) => (
              <tr key={a.id}>
                <td className="px-4 py-2 text-xs text-slate-400">{i + 1}</td>
                <td className="px-4 py-2 text-slate-600 text-xs font-mono">
                  {new Date(a.logged_at).toLocaleTimeString()}
                </td>
                <td className="px-4 py-2">
                  <Link
                    to={`/students/${a.student_id}`}
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {a.first_name} {a.last_name}
                  </Link>
                  <p className="text-xs text-slate-500 font-mono">{a.lrn}</p>
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {a.grade_level_name ? (
                    <>
                      {a.grade_level_name}
                      <span className="text-slate-400"> · </span>
                      {a.section_name}
                    </>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-2">
                  {a.sync_source === 'offline_synced' ? (
                    <StatusBadge tone="amber">offline ↑</StatusBadge>
                  ) : (
                    <StatusBadge tone="green">online</StatusBadge>
                  )}
                </td>
                {canManage && (
                  <td className="px-4 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeAttendee(a)}
                      disabled={busy === a.id}
                      title="Remove from session"
                      className="text-slate-400 hover:text-red-600 disabled:opacity-40"
                    >
                      <XIcon className="h-4 w-4" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {attendees.length === 0 && (
              <tr>
                <td colSpan={canManage ? 6 : 5} className="px-4 py-12 text-center text-sm text-slate-400">
                  No attendees yet. Open the scanner to start logging.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <RecordConsumptionDialog
        open={consumeOpen}
        onClose={() => setConsumeOpen(false)}
        onSaved={refresh}
        sessionId={session.id}
        alreadyConsumedItemIds={consumed.map((c) => c.item_id)}
      />
      <EditSessionDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={refresh}
        session={session}
      />
    </div>
  )
}
