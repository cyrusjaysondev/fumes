import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, ScanLine, WifiOff, Wifi, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { useAttendanceSync } from '@/hooks/useAttendanceSync'
import { NewSessionDialog } from './NewSessionDialog'

interface SessionRow {
  id: string
  session_date: string
  meal_type: 'breakfast' | 'lunch' | 'snack'
  menu: string
  cycle_id: string
  attendance_count: number
}

export function AttendancePage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const sync = useAttendanceSync()
  const canCreate =
    profile && (profile.role === 'school_head' || profile.role === 'coordinator')

  const [rows, setRows] = useState<SessionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('feeding_sessions')
      .select('id, session_date, meal_type, menu, cycle_id, attendance_records(count)')
      .order('session_date', { ascending: false })
      .limit(60)
    if (error) {
      setError(error.message)
    } else {
      setRows(
        (data ?? []).map((s) => ({
          id: s.id,
          session_date: s.session_date,
          meal_type: s.meal_type,
          menu: s.menu,
          cycle_id: s.cycle_id,
          attendance_count:
            (s.attendance_records as Array<{ count: number }> | null)?.[0]
              ?.count ?? 0,
        })),
      )
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const today = new Date().toISOString().slice(0, 10)
  const todays = rows.filter((r) => r.session_date === today)
  const recent = rows.filter((r) => r.session_date !== today).slice(0, 20)

  return (
    <div className="p-8">
      <PageHeader
        title="Attendance"
        description="Daily feeding sessions. Tap a session to scan or review attendees."
        actions={
          canCreate ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              New session
            </Button>
          ) : null
        }
      />

      <div className="mb-6 flex items-center gap-3">
        {sync.isOnline ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <Wifi className="h-3 w-3" /> Online
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            <WifiOff className="h-3 w-3" /> Offline
          </div>
        )}
        {sync.pending > 0 && (
          <button
            type="button"
            onClick={sync.sync}
            disabled={!sync.isOnline || sync.syncing}
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
          >
            {sync.syncing
              ? `Syncing ${sync.pending}…`
              : `Pending sync · ${sync.pending}`}
          </button>
        )}
        {sync.lastResult && sync.pending === 0 && (
          <span className="text-xs text-slate-500">
            {sync.lastResult.synced} synced
            {sync.lastResult.duplicates > 0 &&
              ` · ${sync.lastResult.duplicates} duplicates skipped`}
          </span>
        )}
      </div>

      {sync.lastError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">Sync failed</p>
            <p className="text-xs mt-0.5">{sync.lastError}</p>
          </div>
          <button
            type="button"
            onClick={sync.sync}
            disabled={!sync.isOnline || sync.syncing}
            className="text-xs font-medium text-red-700 hover:text-red-800 underline disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Today</h2>
        {todays.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No sessions today.{' '}
            {canCreate && (
              <button
                onClick={() => setOpen(true)}
                className="text-brand-600 underline hover:text-brand-700"
              >
                Create one →
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {todays.map((r) => (
              <SessionCard key={r.id} row={r} onScan={() => navigate(`/attendance/${r.id}/scan`)} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-700 mb-2">Recent</h2>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Meal</th>
                <th className="px-4 py-3 font-medium">Menu</th>
                <th className="px-4 py-3 font-medium">Attendees</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent.map((r) => (
                <tr
                  key={r.id}
                  className="hover:bg-slate-50 cursor-pointer"
                  onClick={() => navigate(`/attendance/${r.id}`)}
                >
                  <td className="px-4 py-3 text-slate-700">{r.session_date}</td>
                  <td className="px-4 py-3 capitalize text-slate-700">{r.meal_type}</td>
                  <td className="px-4 py-3 text-slate-600">{r.menu}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone="slate">{r.attendance_count}</StatusBadge>
                  </td>
                </tr>
              ))}
              {!loading && recent.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-sm text-slate-400">
                    No prior sessions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <NewSessionDialog
        open={open}
        onClose={() => setOpen(false)}
        onCreated={(id) => {
          setOpen(false)
          navigate(`/attendance/${id}/scan`)
        }}
      />
    </div>
  )
}

function SessionCard({
  row,
  onScan,
}: {
  row: SessionRow
  onScan: () => void
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">
            {row.meal_type}
          </p>
          <p className="text-sm font-medium text-slate-900 mt-1 line-clamp-2">
            {row.menu}
          </p>
        </div>
        <StatusBadge tone="slate">{row.attendance_count}</StatusBadge>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <Link
          to={`/attendance/${row.id}`}
          className="text-xs text-slate-500 hover:text-slate-700"
        >
          View attendees
        </Link>
        <Button size="sm" onClick={onScan}>
          <ScanLine className="h-4 w-4" />
          Scan
        </Button>
      </div>
    </div>
  )
}
