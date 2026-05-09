import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import { downloadXlsx } from '@/lib/reports'
import { fullName } from '@/lib/student'
import { nutritionalStatusLabel, nutritionalStatusTone } from '@/lib/bmi'
import type { GradeLevel, NutritionalStatus, Section } from '@/types'
import { ReportToolbar } from './ReportToolbar'
import { ReportPrintShell } from './ReportPrintShell'

interface Row {
  id: string
  lrn: string
  first_name: string
  middle_name: string | null
  last_name: string
  suffix: string | null
  sex: 'male' | 'female'
  birthdate: string
  is_4ps_beneficiary: boolean
  grade_level_name: string | null
  section_name: string | null
  bmi: number | null
  nutritional_status: NutritionalStatus | null
}

export function SbfpForm1Page() {
  return <SbfpForm1Inner />
}

export function SbfpForm1PrintPage() {
  return <SbfpForm1Inner print />
}

function SbfpForm1Inner({ print = false }: { print?: boolean }) {
  const [params] = useSearchParams()
  const [rows, setRows] = useState<Row[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)

  const sectionParam = params.get('section') ?? ''
  const [section, setSection] = useState(sectionParam)

  const refresh = useCallback(async () => {
    setLoading(true)
    const [studs, latest, secs, gls] = await Promise.all([
      supabase
        .from('v_student_with_section')
        .select(
          'id, lrn, first_name, middle_name, last_name, suffix, sex, birthdate, is_4ps_beneficiary, section_id, grade_level_name, section_name',
        )
        .eq('status', 'active')
        .order('grade_order')
        .order('last_name'),
      supabase
        .from('v_student_latest_health')
        .select('student_id, bmi, nutritional_status'),
      supabase.from('sections').select('*').order('grade_level_id'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ])
    if (secs.data) setSections(secs.data)
    if (gls.data) setGrades(gls.data)

    const map = new Map<string, { bmi: number | null; nutritional_status: NutritionalStatus | null }>()
    for (const r of latest.data ?? []) {
      map.set(r.student_id!, {
        bmi: r.bmi ?? null,
        nutritional_status: r.nutritional_status ?? null,
      })
    }

    setRows(
      (studs.data ?? []).map((s) => ({
        ...(s as unknown as Row),
        bmi: map.get(s.id!)?.bmi ?? null,
        nutritional_status: map.get(s.id!)?.nutritional_status ?? null,
      })),
    )
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const filtered = useMemo(
    () =>
      section
        ? rows.filter(
            (r) =>
              sections.find((s) => s.id === section)?.name === r.section_name &&
              sections.find((s) => s.id === section)?.grade_level_id ===
                grades.find((g) => g.name === r.grade_level_name)?.id,
          )
        : rows,
    [rows, section, sections, grades],
  )

  const sectionLabel = (() => {
    const s = sections.find((x) => x.id === section)
    if (!s) return 'All sections'
    const g = grades.find((g) => g.id === s.grade_level_id)
    return `${g?.name ?? '—'} · ${s.name}`
  })()

  function exportXlsx() {
    const sheetRows = filtered.map((r, i) => ({
      No: i + 1,
      LRN: r.lrn,
      'Last Name': r.last_name,
      'First Name': r.first_name,
      'Middle Name': r.middle_name ?? '',
      Sex: r.sex,
      Birthdate: r.birthdate,
      Grade: r.grade_level_name ?? '',
      Section: r.section_name ?? '',
      '4Ps': r.is_4ps_beneficiary ? 'Yes' : 'No',
      'Baseline BMI': r.bmi ?? '',
      Classification:
        r.nutritional_status && nutritionalStatusLabel[r.nutritional_status],
    }))
    downloadXlsx(`SBFP-Form-1-${new Date().toISOString().slice(0, 10)}.xlsx`, [
      { name: 'Master List', rows: sheetRows },
    ])
  }

  const tableRows = (
    <table className="w-full text-xs">
      <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wide text-slate-500">
        <tr>
          <th className="px-2 py-2 font-medium">#</th>
          <th className="px-2 py-2 font-medium">LRN</th>
          <th className="px-2 py-2 font-medium">Last name</th>
          <th className="px-2 py-2 font-medium">First name</th>
          <th className="px-2 py-2 font-medium">Sex</th>
          <th className="px-2 py-2 font-medium">Birthdate</th>
          <th className="px-2 py-2 font-medium">Grade · Section</th>
          <th className="px-2 py-2 font-medium">4Ps</th>
          <th className="px-2 py-2 font-medium text-right">BMI</th>
          <th className="px-2 py-2 font-medium">Classification</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {filtered.map((r, i) => (
          <tr key={r.id}>
            <td className="px-2 py-1.5 text-slate-500">{i + 1}</td>
            <td className="px-2 py-1.5 font-mono text-[11px]">{r.lrn}</td>
            <td className="px-2 py-1.5">{r.last_name}</td>
            <td className="px-2 py-1.5">{r.first_name}</td>
            <td className="px-2 py-1.5 capitalize">{r.sex}</td>
            <td className="px-2 py-1.5 text-slate-600">{r.birthdate}</td>
            <td className="px-2 py-1.5 text-slate-700">
              {r.grade_level_name ? `${r.grade_level_name} · ${r.section_name}` : '—'}
            </td>
            <td className="px-2 py-1.5 text-slate-600">{r.is_4ps_beneficiary ? '✓' : ''}</td>
            <td className="px-2 py-1.5 text-right">{r.bmi?.toFixed(2) ?? '—'}</td>
            <td className="px-2 py-1.5">
              {r.nutritional_status ? (
                print ? (
                  nutritionalStatusLabel[r.nutritional_status]
                ) : (
                  <StatusBadge tone={nutritionalStatusTone[r.nutritional_status]}>
                    {nutritionalStatusLabel[r.nutritional_status]}
                  </StatusBadge>
                )
              ) : (
                '—'
              )}
            </td>
          </tr>
        ))}
        {!loading && filtered.length === 0 && (
          <tr>
            <td colSpan={10} className="px-3 py-12 text-center text-slate-400">
              No active beneficiaries match this filter.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )

  if (print) {
    return (
      <ReportPrintShell
        backTo={`/reports/sbfp-form-1${section ? `?section=${section}` : ''}`}
        title="SBFP Form 1 — Master List of Beneficiaries"
        subtitle={`Total: ${filtered.length} active beneficiaries`}
        meta={
          <>
            <span><b>Section:</b> {sectionLabel}</span>
            <span><b>Date generated:</b> {new Date().toLocaleDateString()}</span>
          </>
        }
      >
        {tableRows}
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
        title="SBFP Form 1 — Master List of Beneficiaries"
        subtitle={`${filtered.length} of ${rows.length} active beneficiaries`}
        onExportXlsx={exportXlsx}
        printPath={`/reports/sbfp-form-1/print${section ? `?section=${section}` : ''}`}
        printDisabled={filtered.length === 0}
        exportDisabled={filtered.length === 0}
      />

      <div className="mb-4 flex items-center gap-2">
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
        <p className="text-xs text-slate-500 ml-auto">
          {loading ? 'Loading…' : `${filtered.length} rows`}
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {tableRows}
      </div>
    </div>
  )
}

void fullName // tree-shake guard
