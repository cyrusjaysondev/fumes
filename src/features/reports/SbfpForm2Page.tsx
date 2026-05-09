import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Select, Input } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import { downloadXlsx } from '@/lib/reports'
import type { GradeLevel, Section } from '@/types'
import { ReportToolbar } from './ReportToolbar'
import { ReportPrintShell } from './ReportPrintShell'

interface StudentRow {
  id: string
  lrn: string
  first_name: string
  last_name: string
  section_id: string | null
}
interface AttRow {
  student_id: string
  session_date: string
}

function startOfWeek(d: Date) {
  const day = d.getDay() // 0 Sun … 6 Sat
  const monday = new Date(d)
  const offset = day === 0 ? -6 : 1 - day
  monday.setDate(d.getDate() + offset)
  monday.setHours(0, 0, 0, 0)
  return monday
}

function fmtDate(d: Date) {
  return d.toISOString().slice(0, 10)
}

function buildWeek(start: Date) {
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

export function SbfpForm2Page() {
  return <Form2Inner />
}
export function SbfpForm2PrintPage() {
  return <Form2Inner print />
}

function Form2Inner({ print = false }: { print?: boolean }) {
  const [params] = useSearchParams()
  const [sections, setSections] = useState<Section[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [students, setStudents] = useState<StudentRow[]>([])
  const [attendance, setAttendance] = useState<AttRow[]>([])
  const [loading, setLoading] = useState(true)

  const today = new Date()
  const defaultSection = params.get('section') ?? ''
  const defaultWeekStart = params.get('week') ?? fmtDate(startOfWeek(today))
  const [section, setSection] = useState(defaultSection)
  const [weekStart, setWeekStart] = useState(defaultWeekStart)

  const weekDates = useMemo(
    () => buildWeek(new Date(weekStart + 'T00:00:00')),
    [weekStart],
  )
  const weekIsoDates = weekDates.map(fmtDate)

  const refresh = useCallback(async () => {
    setLoading(true)
    const [secs, gls] = await Promise.all([
      supabase.from('sections').select('*').order('grade_level_id'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ])
    if (secs.data) setSections(secs.data)
    if (gls.data) setGrades(gls.data)

    const studsBuilder = supabase
      .from('students')
      .select('id, lrn, first_name, last_name, section_id')
      .eq('status', 'active')
      .order('last_name')
    const studs = section
      ? await studsBuilder.eq('section_id', section)
      : await studsBuilder
    const studentRows = (studs.data ?? []) as StudentRow[]
    setStudents(studentRows)

    if (studentRows.length === 0) {
      setAttendance([])
      setLoading(false)
      return
    }

    const ids = studentRows.map((s) => s.id)
    const att = await supabase
      .from('attendance_records')
      .select('student_id, feeding_sessions!inner(session_date)')
      .in('student_id', ids)
      .gte('feeding_sessions.session_date', weekIsoDates[0])
      .lte('feeding_sessions.session_date', weekIsoDates[weekIsoDates.length - 1])
    setAttendance(
      (att.data ?? []).map((r) => ({
        student_id: r.student_id,
        session_date: (r.feeding_sessions as unknown as { session_date: string })
          .session_date,
      })),
    )
    setLoading(false)
  }, [section, weekStart, weekIsoDates])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Per-student presence by date
  const presence = useMemo(() => {
    const m = new Map<string, Set<string>>()
    for (const a of attendance) {
      let s = m.get(a.student_id)
      if (!s) {
        s = new Set()
        m.set(a.student_id, s)
      }
      s.add(a.session_date)
    }
    return m
  }, [attendance])

  const sectionLabel = (() => {
    const s = sections.find((x) => x.id === section)
    if (!s) return 'All sections'
    const g = grades.find((g) => g.id === s.grade_level_id)
    return `${g?.name ?? '—'} · ${s.name}`
  })()

  function exportXlsx() {
    const sheet = students.map((st, i) => {
      const row: Record<string, unknown> = {
        No: i + 1,
        LRN: st.lrn,
        Name: `${st.last_name}, ${st.first_name}`,
      }
      let total = 0
      for (const d of weekIsoDates) {
        const present = presence.get(st.id)?.has(d) ? 1 : 0
        row[d.slice(5)] = present ? '✓' : ''
        total += present
      }
      row.Total = total
      return row
    })
    downloadXlsx(`SBFP-Form-2-${weekStart}.xlsx`, [{ name: 'Daily Attendance', rows: sheet }])
  }

  const table = (
    <table className="w-full text-xs">
      <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wide text-slate-500">
        <tr>
          <th className="px-2 py-2 font-medium">#</th>
          <th className="px-2 py-2 font-medium">LRN</th>
          <th className="px-2 py-2 font-medium">Name</th>
          {weekDates.map((d) => (
            <th key={d.toISOString()} className="px-2 py-2 font-medium text-center">
              {d.toLocaleDateString(undefined, { weekday: 'short' })}
              <br />
              <span className="font-normal text-slate-400">
                {d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
            </th>
          ))}
          <th className="px-2 py-2 font-medium text-right">Total</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {students.map((st, i) => {
          const set = presence.get(st.id)
          let total = 0
          return (
            <tr key={st.id}>
              <td className="px-2 py-1.5 text-slate-500">{i + 1}</td>
              <td className="px-2 py-1.5 font-mono">{st.lrn}</td>
              <td className="px-2 py-1.5">
                {st.last_name}, {st.first_name}
              </td>
              {weekIsoDates.map((d) => {
                const ok = set?.has(d)
                if (ok) total++
                return (
                  <td
                    key={d}
                    className={`px-2 py-1.5 text-center ${
                      ok ? 'text-emerald-700 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    {ok ? '✓' : '·'}
                  </td>
                )
              })}
              <td className="px-2 py-1.5 text-right font-semibold">{total}</td>
            </tr>
          )
        })}
        {!loading && students.length === 0 && (
          <tr>
            <td colSpan={3 + weekDates.length + 1} className="px-3 py-10 text-center text-slate-400">
              No active students match these filters.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )

  if (print) {
    return (
      <ReportPrintShell
        backTo={`/reports/sbfp-form-2?section=${section}&week=${weekStart}`}
        title="SBFP Form 2 — Daily Feeding Attendance Sheet"
        subtitle={`Week of ${weekStart}`}
        meta={
          <>
            <span><b>Section:</b> {sectionLabel}</span>
            <span><b>Students:</b> {students.length}</span>
          </>
        }
      >
        {table}
      </ReportPrintShell>
    )
  }

  return (
    <div className="p-8 max-w-6xl">
      <Link
        to="/reports"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to reports
      </Link>
      <ReportToolbar
        title="SBFP Form 2 — Daily Feeding Attendance Sheet"
        subtitle={`Week of ${weekStart} · ${students.length} students`}
        onExportXlsx={exportXlsx}
        printPath={`/reports/sbfp-form-2/print?section=${section}&week=${weekStart}`}
        printDisabled={students.length === 0}
        exportDisabled={students.length === 0}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          className="max-w-sm"
          value={section}
          onChange={(e) => setSection(e.target.value)}
        >
          <option value="">All sections</option>
          {sections.map((s) => {
            const g = grades.find((x) => x.id === s.grade_level_id)
            return (
              <option key={s.id} value={s.id}>
                {g?.name} · {s.name}
              </option>
            )
          })}
        </Select>
        <Input
          type="date"
          className="max-w-[180px]"
          value={weekStart}
          onChange={(e) => setWeekStart(e.target.value)}
        />
        <span className="text-xs text-slate-500">
          (Mon-Fri starting from this date)
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {table}
      </div>
    </div>
  )
}
