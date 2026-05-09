import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText, Upload } from 'lucide-react'
import Papa from 'papaparse'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { supabase } from '@/lib/supabase'
import type { GradeLevel, Section } from '@/types'

interface RawRow {
  lrn?: string
  first_name?: string
  middle_name?: string
  last_name?: string
  suffix?: string
  birthdate?: string
  sex?: string
  guardian_name?: string
  guardian_contact?: string
  is_4ps?: string
}

interface ValidatedRow {
  ok: boolean
  reason?: string
  row: {
    lrn: string
    first_name: string
    middle_name: string | null
    last_name: string
    suffix: string | null
    birthdate: string
    sex: 'male' | 'female'
    section_id: string | null
    guardian_name: string | null
    guardian_contact: string | null
    is_4ps_beneficiary: boolean
  }
}

const TEMPLATE = [
  'lrn,first_name,middle_name,last_name,suffix,birthdate,sex,guardian_name,guardian_contact,is_4ps',
  '123456789012,Juan,Cruz,Dela Cruz,Jr.,2014-03-15,male,Maria Dela Cruz,+639170001234,true',
].join('\n')

export function ImportStudentsPage() {
  const navigate = useNavigate()
  const [sections, setSections] = useState<Section[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [sectionId, setSectionId] = useState<string>('')
  const [validated, setValidated] = useState<ValidatedRow[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<{ inserted: number; failed: number } | null>(
    null,
  )

  useEffect(() => {
    Promise.all([
      supabase.from('sections').select('*').order('grade_level_id').order('name'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ]).then(([s, g]) => {
      if (s.data) setSections(s.data)
      if (g.data) setGrades(g.data)
    })
  }, [])

  function downloadTemplate() {
    const blob = new Blob([TEMPLATE], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'students-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function validate(rows: RawRow[]): ValidatedRow[] {
    return rows.map((r) => {
      const lrn = (r.lrn ?? '').trim()
      const first_name = (r.first_name ?? '').trim()
      const last_name = (r.last_name ?? '').trim()
      const birthdate = (r.birthdate ?? '').trim()
      const sex = (r.sex ?? '').trim().toLowerCase()
      const reasons: string[] = []
      if (!/^\d{12}$/.test(lrn)) reasons.push('LRN must be 12 digits')
      if (!first_name) reasons.push('first_name required')
      if (!last_name) reasons.push('last_name required')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) reasons.push('birthdate must be YYYY-MM-DD')
      else if (new Date(birthdate) > new Date()) reasons.push('birthdate is in future')
      if (!['male', 'female'].includes(sex)) reasons.push('sex must be male or female')
      return {
        ok: reasons.length === 0,
        reason: reasons.join('; '),
        row: {
          lrn,
          first_name,
          middle_name: r.middle_name?.trim() || null,
          last_name,
          suffix: r.suffix?.trim() || null,
          birthdate,
          sex: sex as 'male' | 'female',
          section_id: sectionId || null,
          guardian_name: r.guardian_name?.trim() || null,
          guardian_contact: r.guardian_contact?.trim() || null,
          is_4ps_beneficiary: ['1', 'true', 'yes'].includes(
            (r.is_4ps ?? '').toLowerCase().trim(),
          ),
        },
      }
    })
  }

  function onFileChange(file: File | undefined) {
    if (!file) return
    setResult(null)
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (parsed) => setValidated(validate(parsed.data)),
    })
  }

  async function commit() {
    setSubmitting(true)
    let inserted = 0
    let failed = 0
    for (const v of validated) {
      if (!v.ok) {
        failed++
        continue
      }
      const { error } = await supabase.from('students').insert({
        ...v.row,
        qr_code: '', // server trigger fills this in
      })
      if (error) {
        failed++
        v.ok = false
        v.reason = error.message
      } else {
        inserted++
      }
    }
    setSubmitting(false)
    setResult({ inserted, failed })
    setValidated([...validated])
  }

  const okCount = validated.filter((v) => v.ok).length
  const errCount = validated.length - okCount

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to="/students"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to students
      </Link>
      <PageHeader
        title="Bulk import students"
        description="Upload a CSV roster to enroll a section at once."
        actions={
          <Button variant="secondary" onClick={downloadTemplate}>
            <FileText className="h-4 w-4" />
            Download template
          </Button>
        }
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
        <h2 className="text-base font-semibold text-slate-900 mb-3">1. Pick a section</h2>
        <p className="text-sm text-slate-500 mb-3">
          All imported students will be assigned to this section. Leave blank to
          import without a section.
        </p>
        <Select
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          className="max-w-md"
        >
          <option value="">— unassigned —</option>
          {sections.map((s) => {
            const g = grades.find((x) => x.id === s.grade_level_id)
            return (
              <option key={s.id} value={s.id}>
                {g?.name} — {s.name}
              </option>
            )
          })}
        </Select>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
        <h2 className="text-base font-semibold text-slate-900 mb-3">2. Upload CSV</h2>
        <p className="text-sm text-slate-500 mb-4">
          Required columns: <code className="text-xs bg-slate-100 px-1 rounded">lrn</code>,{' '}
          <code className="text-xs bg-slate-100 px-1 rounded">first_name</code>,{' '}
          <code className="text-xs bg-slate-100 px-1 rounded">last_name</code>,{' '}
          <code className="text-xs bg-slate-100 px-1 rounded">birthdate</code>,{' '}
          <code className="text-xs bg-slate-100 px-1 rounded">sex</code>.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => onFileChange(e.target.files?.[0])}
          className="text-sm"
        />
      </div>

      {validated.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">3. Review & commit</h2>
              <p className="text-sm text-slate-500">
                {okCount} valid · {errCount} with issues · {validated.length} total
              </p>
            </div>
            {!result && (
              <Button onClick={commit} disabled={submitting || okCount === 0}>
                <Upload className="h-4 w-4" />
                {submitting ? 'Importing…' : `Import ${okCount} students`}
              </Button>
            )}
            {result && (
              <Button onClick={() => navigate('/students')}>
                Done — view students
              </Button>
            )}
          </div>

          {result && (
            <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 mb-4">
              Inserted {result.inserted} · failed {result.failed}.
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">LRN</th>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Birthdate</th>
                  <th className="px-3 py-2 font-medium">Sex</th>
                  <th className="px-3 py-2 font-medium">Issue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validated.map((v, i) => (
                  <tr key={i} className={v.ok ? '' : 'bg-red-50/40'}>
                    <td className="px-3 py-2">
                      {v.ok ? (
                        <StatusBadge tone="green">OK</StatusBadge>
                      ) : (
                        <StatusBadge tone="red">Error</StatusBadge>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">{v.row.lrn}</td>
                    <td className="px-3 py-2">
                      {v.row.first_name} {v.row.last_name}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{v.row.birthdate}</td>
                    <td className="px-3 py-2 text-slate-600 capitalize">{v.row.sex}</td>
                    <td className="px-3 py-2 text-xs text-red-700">{v.reason ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
