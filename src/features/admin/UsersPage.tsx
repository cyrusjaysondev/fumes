import { useCallback, useEffect, useState } from 'react'
import { Search, UserPlus, MoreVertical } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import type { Profile, UserRole } from '@/types'
import { InviteUserDialog } from './InviteUserDialog'

const roleLabels: Record<UserRole, string> = {
  school_head: 'School Head',
  coordinator: 'Coordinator',
  teacher: 'Teacher',
}

const roleTones: Record<UserRole, 'blue' | 'green' | 'amber'> = {
  school_head: 'blue',
  coordinator: 'green',
  teacher: 'amber',
}

export function UsersPage() {
  const { profile: currentUser } = useAuth()
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('full_name', { ascending: true })
    if (error) setError(error.message)
    else setUsers(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function toggleActive(user: Profile) {
    setBusyId(user.id)
    const { error } = await supabase.rpc('admin_set_user_active', {
      p_user_id: user.id,
      p_is_active: !user.is_active,
    })
    setBusyId(null)
    if (error) {
      alert(error.message)
      return
    }
    await refresh()
  }

  async function changeRole(user: Profile, role: UserRole) {
    if (role === user.role) return
    setBusyId(user.id)
    const { error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', user.id)
    setBusyId(null)
    if (error) {
      alert(error.message)
      return
    }
    await refresh()
  }

  const filtered = users.filter((u) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    )
  })

  return (
    <div className="p-8">
      <PageHeader
        title="Users"
        description="Manage staff accounts, roles, and access."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Invite user
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, role…"
            className="pl-9"
          />
        </div>
        <p className="text-xs text-slate-500 ml-auto">
          {loading ? 'Loading…' : `${filtered.length} of ${users.length}`}
        </p>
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
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => {
              const isSelf = u.id === currentUser?.id
              const busy = busyId === u.id
              return (
                <tr key={u.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{u.full_name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={isSelf || busy}
                      onChange={(e) => changeRole(u, e.target.value as UserRole)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs disabled:bg-slate-50 disabled:text-slate-400"
                    >
                      <option value="school_head">School Head</option>
                      <option value="coordinator">Coordinator</option>
                      <option value="teacher">Teacher</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {u.is_active ? (
                      <StatusBadge tone={roleTones[u.role]}>
                        {roleLabels[u.role]} · Active
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="red">Deactivated</StatusBadge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isSelf ? (
                      <span className="text-xs text-slate-400">You</span>
                    ) : (
                      <Button
                        size="sm"
                        variant={u.is_active ? 'secondary' : 'primary'}
                        onClick={() => toggleActive(u)}
                        disabled={busy}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </Button>
                    )}
                  </td>
                </tr>
              )
            })}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-sm text-slate-400">
                  <MoreVertical className="h-5 w-5 mx-auto mb-2 opacity-50" />
                  No users match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <InviteUserDialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onCreated={refresh}
      />
    </div>
  )
}
