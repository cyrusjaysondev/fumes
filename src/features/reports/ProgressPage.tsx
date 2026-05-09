import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Equal, ArrowDown } from 'lucide-react'
import { Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { downloadXlsx } from '@/lib/reports'
import { nutritionalStatusLabel, nutritionalStatusTone } from '@/lib/bmi'
import type { CycleNutritionProgress, GradeLevel, Section } from '@/types'
import { ReportToolbar } from './ReportToolbar'
import { ReportPrintShell } from './ReportPrintShell'

interface Row extends CycleNutritionProgress {
  grade_level_name: string | null
  section_name: string | null
}

const sevRank: Record<string, number> = {
  severely_wasted: 0,
  wasted: 1,
  normal: 2,
  overweight: 1,
  obese: 0,
}

function direction(pre: string | null, post: string | null) {
  if (!pre || !post) return 'pending'
  const a = sevRank[pre] ?? 1
  const b = sevRank[post] ?? 1
  if (b > a) return 'improved'
  if (b < a) return 'declined'
  return 'same'
}

export function ProgressPage() {
  return <Inner />
}
export function ProgressPrintPage() {
  return <Inner print />
}

function Inner({ print = false }: { print?: boolean }) {
  const [rows, setRows] = useState<Row[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [section, setSection] = useState('')
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    const [prog, secs, gls] = await Promise.all([
      supabase.from('v_cycle_nutrition_progress').select('*'),
      supabase.from('sections').select('*'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ])
    if (secs.data) setSections(secs.data)
    if (gls.data) setGrades(gls.data)

    const secMap = new Map(secs.data?.map((s) => [s.id, s]) ?? [])
    const gradeMap = new Map(gls.data?.map((g) => [g.id, g]) ?? [])
    setRows(
      (prog.data ?? []).map((p) => {
        const sec = p.section_id ? secMap.get(p.section_id) : null
        return {
          ...(p as CycleNutritionProgress),
          section_name: sec?.name ?? null,
          grade_level_name: sec ? gradeMap.get(sec.grade_level_id)?.name ?? null : null,
        }
      }),
    )
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filtered = useMemo(
    () =>
      section
        ? rows.filter((r) => r.section_id === section)
        : rows,
    [rows, section],
  )

  const counts = useMemo(() => {
    const out = { improved: 0, same: 0, declined: 0, pending: 0 }
    for (const r of filtered) {
      const d = direction(r.pre_status, r.post_status)
      out[d as keyof typeof out]++
    }
    return out
  }, [filtered])

  const sectionLabel = (() => {
    const s = sections.find((x) => x.id === section)
    if (!s) return 'All sections'
    const g = grades.find((g) => g.id === s.grade_level_id)
    return `${g?.name ?? '—'} · ${s.name}`
  })()

  function exportXlsx() {
    downloadXlsx(
      `Cycle-Progress-${new Date().toISOString().slice(0, 10)}.xlsx`,
      [
        {
          name: 'Pre-Mid-Post',
          rows: filtered.map((r, i) => ({
            No: i + 1,
            LRN: r.lrn,
            Name: `${r.last_name}, ${r.first_name}`,
            Section: r.section_name ?? '',
            'Pre BMI': r.pre_bmi ?? '',
            'Pre status':
              r.pre_status && nutritionalStatusLabel[r.pre_status as keyof typeof nutritionalStatusLabel],
            'Mid BMI': r.mid_bmi ?? '',
            'Mid status':
              r.mid_status && nutritionalStatusLabel[r.mid_status as keyof typeof nutritionalStatusLabel],
            'Post BMI': r.post_bmi ?? '',
            'Post status':
              r.post_status && nutritionalStatusLabel[r.post_status as keyof typeof nutritionalStatusLabel],
            Outcome: direction(r.pre_status, r.post_status),
          })),
        },
      ],
    )
  }

  const table = (
    <table className="w-full text-xs">
      <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wide text-slate-500">
        <tr>
          <th className="px-2 py-2 font-medium">#</th>
          <th className="px-2 py-2 font-medium">LRN</th>
          <th className="px-2 py-2 font-medium">Student</th>
          <th className="px-2 py-2 font-medium">Section</th>
          <th className="px-2 py-2 font-medium">Pre</th>
          <th className="px-2 py-2 font-medium">Mid</th>
          <th className="px-2 py-2 font-medium">Post</th>
          <th className="px-2 py-2 font-medium">Outcome</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {filtered.map((r, i) => {
          const d = direction(r.pre_status, r.post_status)
          return (
            <tr key={r.student_id ?? i}>
              <td className="px-2 py-1.5 text-slate-500">{i + 1}</td>
              <td className="px-2 py-1.5 font-mono">{r.lrn}</td>
              <td className="px-2 py-1.5">
                {r.last_name}, {r.first_name}
              </td>
              <td className="px-2 py-1.5 text-slate-600">
                {r.grade_level_name && r.section_name
                  ? `${r.grade_level_name} · ${r.section_name}`
                  : '—'}
              </td>
              <PhaseCell bmi={r.pre_bmi} status={r.pre_status} print={print} />
              <PhaseCell bmi={r.mid_bmi} status={r.mid_status} print={print} />
              <PhaseCell bmi={r.post_bmi} status={r.post_status} print={print} />
              <td className="px-2 py-1.5">
                <OutcomeBadge dir={d} />
              </td>
            </tr>
          )
        })}
        {!loading && filtered.length === 0 && (
          <tr>
            <td colSpan={8} className="px-3 py-12 text-center text-slate-400">
              No nutrition records yet for this filter.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )

  const summary = (
    <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      {(
        [
          ['improved', 'Improved', 'green'],
          ['same', 'No change', 'slate'],
          ['declined', 'Declined', 'red'],
          ['pending', 'No endline', 'amber'],
        ] as const
      ).map(([key, label, tone]) => (
        <div key={key} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500">
            <StatusBadge tone={tone}>{label}</StatusBadge>
          </div>
          <p className="text-2xl font-semibold text-slate-900 mt-2">
            {counts[key]}
          </p>
        </div>
      ))}
    </section>
  )

  if (print) {
    return (
      <ReportPrintShell
        backTo={`/reports/progress${section ? `?section=${section}` : ''}`}
        title="Pre / Mid / Post Nutritional Progress"
        meta={
          <>
            <span><b>Section:</b> {sectionLabel}</span>
            <span><b>Students:</b> {filtered.length}</span>
            <span><b>Generated:</b> {new Date().toLocaleDateString()}</span>
          </>
        }
      >
        {summary}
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
        title="Pre / Mid / Post nutrition progress"
        subtitle={`${filtered.length} students with at least one assessment`}
        onExportXlsx={exportXlsx}
        printPath={`/reports/progress/print${section ? `?section=${section}` : ''}`}
        printDisabled={filtered.length === 0}
        exportDisabled={filtered.length === 0}
      />

      <div className="mb-4">
        <Select
          value={section}
          onChange={(e) => setSection(e.target.value)}
          className="max-w-sm"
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
      </div>

      {summary}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {table}
      </div>
    </div>
  )
}

function PhaseCell({
  bmi,
  status,
  print,
}: {
  bmi: number | null
  status: string | null
  print: boolean
}) {
  if (!bmi || !status) return <td className="px-2 py-1.5 text-slate-300">—</td>
  const label = nutritionalStatusLabel[status as keyof typeof nutritionalStatusLabel] ?? status
  const tone = nutritionalStatusTone[status as keyof typeof nutritionalStatusTone] ?? 'slate'
  return (
    <td className="px-2 py-1.5 whitespace-nowrap">
      <span className="font-medium text-slate-900">{Number(bmi).toFixed(2)}</span>
      <span className="text-slate-300 mx-1">·</span>
      {print ? (
        <span className="text-slate-700 text-[11px]">{label}</span>
      ) : (
        <StatusBadge tone={tone}>{label}</StatusBadge>
      )}
    </td>
  )
}

function OutcomeBadge({ dir }: { dir: string }) {
  if (dir === 'improved')
    return (
      <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-medium">
        <ArrowRight className="h-3 w-3" /> Improved
      </span>
    )
  if (dir === 'declined')
    return (
      <span className="inline-flex items-center gap-1 text-red-700 text-xs font-medium">
        <ArrowDown className="h-3 w-3" /> Declined
      </span>
    )
  if (dir === 'same')
    return (
      <span className="inline-flex items-center gap-1 text-slate-600 text-xs font-medium">
        <Equal className="h-3 w-3" /> No change
      </span>
    )
  return <span className="text-xs text-amber-700">No endline</span>
}
