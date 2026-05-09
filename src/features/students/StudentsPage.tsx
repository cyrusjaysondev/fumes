import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, UserPlus, Upload } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import type {
  GradeLevel,
  NutritionalStatus,
  Section,
  StudentStatus,
} from '@/types'
import { fullName } from '@/lib/student'
import { nutritionalStatusLabel, nutritionalStatusTone } from '@/lib/bmi'
import { NewStudentDialog } from './NewStudentDialog'

interface Row {
  id: string
  lrn: string
  first_name: string
  middle_name: string | null
  last_name: string
  suffix: string | null
  sex: 'male' | 'female'
  status: StudentStatus
  is_4ps_beneficiary: boolean
  section_id: string | null
  section_name: string | null
  grade_level_id: number | null
  grade_level_name: string | null
  latest_status: NutritionalStatus | null
  has_baseline: boolean
}

export function StudentsPage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const canWrite = profile && (profile.role === 'school_head' || profile.role === 'coordinator')

  const [rows, setRows] = useState<Row[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const [search, setSearch] = useState('')
  const [sectionFilter, setSectionFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<StudentStatus | ''>('active')
  const [nsFilter, setNsFilter] = useState<NutritionalStatus | ''>('')
  const [only4Ps, setOnly4Ps] = useState(false)

  const [eligibilityFilter, setEligibilityFilter] = useState<'' | 'eligible' | 'pending'>('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    const [studs, latest, elig, secs, gls] = await Promise.all([
      supabase
        .from('v_student_with_section')
        .select(
          'id, lrn, first_name, middle_name, last_name, suffix, sex, status, is_4ps_beneficiary, section_id, section_name, grade_level_id, grade_level_name',
        )
        .order('last_name'),
      supabase
        .from('v_student_latest_health')
        .select('student_id, nutritional_status'),
      supabase
        .from('v_student_eligibility')
        .select('student_id, has_baseline'),
      supabase.from('sections').select('*').order('grade_level_id').order('name'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ])
    if (studs.error) {
      setError(studs.error.message)
      setLoading(false)
      return
    }
    const nutritionMap = new Map<string, NutritionalStatus | null>()
    latest.data?.forEach((r) => nutritionMap.set(r.student_id!, r.nutritional_status))
    const eligMap = new Map<string, boolean>()
    elig.data?.forEach((r) => eligMap.set(r.student_id!, r.has_baseline ?? false))
    setRows(
      (studs.data ?? []).map((s) => ({
        ...(s as unknown as Row),
        latest_status: nutritionMap.get(s.id!) ?? null,
        has_baseline: eligMap.get(s.id!) ?? false,
      })),
    )
    if (secs.data) setSections(secs.data)
    if (gls.data) setGrades(gls.data)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (sectionFilter && r.section_id !== sectionFilter) return false
      if (statusFilter && r.status !== statusFilter) return false
      if (nsFilter && r.latest_status !== nsFilter) return false
      if (only4Ps && !r.is_4ps_beneficiary) return false
      if (eligibilityFilter === 'eligible' && !r.has_baseline) return false
      if (eligibilityFilter === 'pending' && r.has_baseline) return false
      if (q) {
        const haystack = `${r.lrn} ${fullName(r)}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [rows, search, sectionFilter, statusFilter, nsFilter, only4Ps, eligibilityFilter])

  const pendingBaselines = rows.filter(
    (r) => r.status === 'active' && !r.has_baseline,
  ).length

  return (
    <div className="p-8">
      <PageHeader
        title="Students"
        description="Manage beneficiaries enrolled in the feeding program."
        actions={
          canWrite ? (
            <>
              <Link to="/students/import">
                <Button variant="secondary">
                  <Upload className="h-4 w-4" />
                  Import CSV
                </Button>
              </Link>
              <Button onClick={() => setDialogOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Enroll student
              </Button>
            </>
          ) : null
        }
      />

      <div className="mb-4 grid grid-cols-1 sm:grid-cols-5 gap-2">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or LRN…"
            className="pl-9"
          />
        </div>
        <Select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
        >
          <option value="">All sections</option>
          {sections.map((s) => {
            const g = grades.find((x) => x.id === s.grade_level_id)
            return (
              <option key={s.id} value={s.id}>
                {g?.name} — {s.name}
              </option>
            )
          })}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StudentStatus | '')}
        >
          <option value="">All enrollments</option>
          <option value="active">Active</option>
          <option value="graduated">Graduated</option>
          <option value="transferred">Transferred</option>
          <option value="dropped">Dropped</option>
        </Select>
        <Select
          value={nsFilter}
          onChange={(e) => setNsFilter(e.target.value as NutritionalStatus | '')}
        >
          <option value="">All nutritional</option>
          <option value="severely_wasted">Severely Wasted</option>
          <option value="wasted">Wasted</option>
          <option value="normal">Normal</option>
          <option value="overweight">Overweight</option>
          <option value="obese">Obese</option>
        </Select>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={only4Ps}
            onChange={(e) => setOnly4Ps(e.target.checked)}
          />
          4Ps beneficiaries only
        </label>
        <Select
          value={eligibilityFilter}
          onChange={(e) =>
            setEligibilityFilter(e.target.value as '' | 'eligible' | 'pending')
          }
          className="max-w-[200px]"
        >
          <option value="">All baselines</option>
          <option value="eligible">Eligible (baseline ✓)</option>
          <option value="pending">Pending baseline</option>
        </Select>
        {pendingBaselines > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            {pendingBaselines} active student{pendingBaselines === 1 ? '' : 's'} without baseline
          </span>
        )}
        <p className="text-xs text-slate-500 ml-auto">
          {loading ? 'Loading…' : `${filtered.length} of ${rows.length}`}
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
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-4 py-3 font-medium">LRN</th>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium">Nutrition</th>
              <th className="px-4 py-3 font-medium">Flags</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <tr
                key={r.id}
                className="hover:bg-slate-50 cursor-pointer"
                onClick={() => navigate(`/students/${r.id}`)}
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{fullName(r)}</p>
                  <p className="text-xs text-slate-500 capitalize">{r.sex}</p>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">
                  {r.lrn}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {r.grade_level_name ? (
                    <span>
                      {r.grade_level_name} <span className="text-slate-400">·</span>{' '}
                      {r.section_name}
                    </span>
                  ) : (
                    <span className="text-slate-400">— unassigned —</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {r.latest_status ? (
                    <StatusBadge tone={nutritionalStatusTone[r.latest_status]}>
                      {nutritionalStatusLabel[r.latest_status]}
                    </StatusBadge>
                  ) : (
                    <span className="text-xs text-slate-400">no record</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {r.is_4ps_beneficiary && <StatusBadge tone="blue">4Ps</StatusBadge>}
                    {r.status === 'active' && !r.has_baseline && (
                      <StatusBadge tone="amber">No baseline</StatusBadge>
                    )}
                    {r.status !== 'active' && (
                      <StatusBadge tone="slate">{r.status}</StatusBadge>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">
                  No students match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <NewStudentDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={(id) => {
          setDialogOpen(false)
          navigate(`/students/${id}`)
        }}
      />
    </div>
  )
}
