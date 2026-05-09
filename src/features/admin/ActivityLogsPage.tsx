import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type { ActivityLog } from '@/types'

interface LogRow extends ActivityLog {
  actor_email: string | null
  actor_name: string | null
}

const actionTones: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'slate'> = {
  profile_created: 'green',
  profile_updated: 'blue',
  profile_deleted: 'red',
}

function relativeTime(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d}d ago`
  return new Date(iso).toLocaleDateString()
}

export function ActivityLogsPage() {
  const [rows, setRows] = useState<LogRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, profiles!activity_logs_user_id_fkey(full_name, email)')
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) setError(error.message)
    else
      setRows(
        (data ?? []).map((row) => {
          const p = row.profiles as unknown as {
            full_name: string
            email: string
          } | null
          return {
            ...(row as ActivityLog),
            actor_email: p?.email ?? null,
            actor_name: p?.full_name ?? null,
          }
        }),
      )
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (actionFilter && r.action !== actionFilter) return false
      if (q) {
        const haystack = `${r.actor_name ?? ''} ${r.actor_email ?? ''} ${r.action} ${r.entity_type} ${JSON.stringify(r.changes ?? {})}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [rows, search, actionFilter])

  const actions = Array.from(new Set(rows.map((r) => r.action)))

  return (
    <div className="p-8 max-w-5xl">
      <PageHeader
        title="Activity logs"
        description="Auditable record of profile changes and system events."
        actions={
          <Button variant="secondary" onClick={refresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by actor, action, entity, or change…"
            className="pl-9"
          />
        </div>
        <Select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
        >
          <option value="">All actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Actor</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Entity</th>
              <th className="px-4 py-3 font-medium">Changes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="px-4 py-2 text-xs text-slate-500 whitespace-nowrap">
                  <p>{relativeTime(r.created_at)}</p>
                  <p className="text-slate-400 font-mono">
                    {new Date(r.created_at).toLocaleString()}
                  </p>
                </td>
                <td className="px-4 py-2">
                  <p className="font-medium text-slate-900">
                    {r.actor_name ?? <span className="text-slate-400">system</span>}
                  </p>
                  {r.actor_email && (
                    <p className="text-xs text-slate-500">{r.actor_email}</p>
                  )}
                </td>
                <td className="px-4 py-2">
                  <StatusBadge tone={actionTones[r.action] ?? 'slate'}>
                    {r.action}
                  </StatusBadge>
                </td>
                <td className="px-4 py-2 text-slate-600">
                  <p>{r.entity_type}</p>
                  {r.entity_id && (
                    <p className="text-xs font-mono text-slate-400 truncate max-w-[180px]">
                      {r.entity_id}
                    </p>
                  )}
                </td>
                <td className="px-4 py-2">
                  {r.changes ? (
                    <details className="group">
                      <summary className="cursor-pointer text-xs text-brand-600 hover:text-brand-700 list-none">
                        {Object.keys(r.changes as object).length} field
                        {Object.keys(r.changes as object).length === 1 ? '' : 's'} ·
                        view
                      </summary>
                      <pre className="mt-2 rounded bg-slate-50 p-2 text-[11px] overflow-x-auto">
                        {JSON.stringify(r.changes, null, 2)}
                      </pre>
                    </details>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                  {rows.length === 0
                    ? 'No activity logged yet.'
                    : 'No entries match your filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
