import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Printer,
  Trash2,
  Pencil,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { QrCode } from '@/components/ui/QrCode'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { buildQrPayload, fullName } from '@/lib/student'
import { nutritionalStatusLabel, nutritionalStatusTone } from '@/lib/bmi'
import type { HealthRecord, Student, StudentEligibility } from '@/types'
import { HealthRecordDialog } from './HealthRecordDialog'
import { EditStudentDialog } from './EditStudentDialog'

interface DetailRow extends Student {
  section_name: string | null
  grade_level_name: string | null
  adviser_name: string | null
  school_year_name: string | null
}

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const canWrite =
    profile && (profile.role === 'school_head' || profile.role === 'coordinator')
  const canMeasure = profile && profile.is_active

  const [student, setStudent] = useState<DetailRow | null>(null)
  const [studentRow, setStudentRow] = useState<Student | null>(null)
  const [records, setRecords] = useState<HealthRecord[]>([])
  const [eligibility, setEligibility] = useState<StudentEligibility | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hrOpen, setHrOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<HealthRecord | null>(null)
  const [editOpen, setEditOpen] = useState(false)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    const [s, raw, h, e] = await Promise.all([
      supabase
        .from('v_student_with_section')
        .select('*')
        .eq('id', id)
        .single(),
      supabase.from('students').select('*').eq('id', id).single(),
      supabase
        .from('health_records')
        .select('*')
        .eq('student_id', id)
        .order('measurement_date', { ascending: false }),
      supabase
        .from('v_student_eligibility')
        .select('*')
        .eq('student_id', id)
        .maybeSingle(),
    ])
    if (s.error) setError(s.error.message)
    else setStudent(s.data as DetailRow)
    if (raw.data) setStudentRow(raw.data as Student)
    if (h.data) setRecords(h.data as HealthRecord[])
    if (e.data) setEligibility(e.data as StudentEligibility)
    setLoading(false)
  }, [id])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function deleteStudent() {
    if (!student) return
    if (!confirm(`Delete ${fullName(student)}? This removes all health records.`)) return
    const { error } = await supabase.from('students').delete().eq('id', student.id)
    if (error) alert(error.message)
    else navigate('/students')
  }

  async function deleteHealthRecord(r: HealthRecord) {
    if (
      !confirm(
        `Delete the health record from ${r.measurement_date}? Eligibility and reports will recompute.`,
      )
    ) {
      return
    }
    const { error } = await supabase
      .from('health_records')
      .delete()
      .eq('id', r.id)
    if (error) alert(error.message)
    else refresh()
  }

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading…</div>
  }
  if (!student) {
    return (
      <div className="p-8">
        <p className="text-sm text-slate-500">{error ?? 'Student not found.'}</p>
        <Link
          to="/students"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-brand-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to students
        </Link>
      </div>
    )
  }

  const qrPayload = buildQrPayload(student.lrn, student.id)
  const latest = records[0]

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to="/students"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to students
      </Link>
      <PageHeader
        title={fullName(student)}
        description={`LRN ${student.lrn} · ${student.grade_level_name ?? 'Unassigned'}${student.section_name ? ' · ' + student.section_name : ''}`}
        actions={
          <>
            <Link to={`/students/${student.id}/qr`} target="_blank" rel="noreferrer">
              <Button variant="secondary">
                <Printer className="h-4 w-4" /> Print card
              </Button>
            </Link>
            {canWrite && (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
            )}
            {canWrite && (
              <Button variant="ghost" onClick={deleteStudent}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            )}
          </>
        }
      />

      {eligibility && !eligibility.has_baseline && student.status === 'active' && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1 text-sm">
            <p className="font-medium text-amber-900">
              Not yet eligible for the cycle
            </p>
            <p className="text-amber-800 mt-0.5">
              {fullName(student)} has no <b>pre-feeding</b> baseline measurement.
              Record one before logging attendance.
            </p>
          </div>
          {canMeasure && (
            <Button size="sm" onClick={() => setHrOpen(true)}>
              <Plus className="h-4 w-4" /> Add baseline
            </Button>
          )}
        </div>
      )}
      {eligibility?.has_baseline && (
        <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 text-xs font-medium">
          <ShieldCheck className="h-3.5 w-3.5" />
          Eligible · baseline recorded {eligibility.last_baseline_at}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Profile</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Sex</dt>
              <dd className="text-slate-900 capitalize">{student.sex}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Birthdate</dt>
              <dd className="text-slate-900">{student.birthdate}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd>
                <StatusBadge tone={student.status === 'active' ? 'green' : 'slate'}>
                  {student.status}
                </StatusBadge>{' '}
                {student.is_4ps_beneficiary && <StatusBadge tone="blue">4Ps</StatusBadge>}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">School year</dt>
              <dd className="text-slate-900">{student.school_year_name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Section</dt>
              <dd className="text-slate-900">
                {student.grade_level_name && student.section_name
                  ? `${student.grade_level_name} · ${student.section_name}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Adviser</dt>
              <dd className="text-slate-900">{student.adviser_name ?? '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">Guardian</dt>
              <dd className="text-slate-900">
                {student.guardian_name ?? '—'}
                {student.guardian_contact && (
                  <span className="text-slate-500"> · {student.guardian_contact}</span>
                )}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">Address</dt>
              <dd className="text-slate-900">{student.address ?? '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col items-center">
          <h2 className="text-base font-semibold text-slate-900 mb-4 self-start">
            QR card
          </h2>
          <QrCode value={qrPayload} size={192} className="rounded-lg" />
          <p className="text-xs text-slate-500 mt-3 text-center">
            Scan during attendance.
            <br />
            Encodes <code className="text-[10px]">{`{lrn, sid}`}</code>.
          </p>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Health records</h2>
            <p className="text-sm text-slate-500">
              {records.length} record{records.length !== 1 ? 's' : ''}
              {latest && ` · latest ${latest.measurement_date}`}
            </p>
          </div>
          {canMeasure && (
            <Button onClick={() => setHrOpen(true)}>
              <Plus className="h-4 w-4" /> Add record
            </Button>
          )}
        </div>

        {records.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            No health records yet.
            {canMeasure && ' Add a baseline (pre-feeding) measurement to get started.'}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Phase</th>
                  <th className="px-4 py-2 font-medium">Height</th>
                  <th className="px-4 py-2 font-medium">Weight</th>
                  <th className="px-4 py-2 font-medium">BMI</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  {canMeasure && (
                    <th className="px-4 py-2 font-medium text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2 text-slate-700">{r.measurement_date}</td>
                    <td className="px-4 py-2 text-slate-600 capitalize">
                      {r.assessment_phase.replace('_', '-')}
                    </td>
                    <td className="px-4 py-2 text-slate-700">{r.height_cm} cm</td>
                    <td className="px-4 py-2 text-slate-700">{r.weight_kg} kg</td>
                    <td className="px-4 py-2 font-medium text-slate-900">
                      {r.bmi?.toFixed(2) ?? '—'}
                    </td>
                    <td className="px-4 py-2">
                      <StatusBadge tone={nutritionalStatusTone[r.nutritional_status]}>
                        {nutritionalStatusLabel[r.nutritional_status]}
                      </StatusBadge>
                    </td>
                    {canMeasure && (
                      <td className="px-4 py-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingRecord(r)}
                            aria-label="Edit health record"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {canWrite && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => deleteHealthRecord(r)}
                              aria-label="Delete health record"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <HealthRecordDialog
        open={hrOpen}
        onClose={() => setHrOpen(false)}
        onSaved={refresh}
        student={student}
      />
      <HealthRecordDialog
        open={editingRecord !== null}
        onClose={() => setEditingRecord(null)}
        onSaved={refresh}
        student={student}
        editing={editingRecord}
      />
      {studentRow && (
        <EditStudentDialog
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={refresh}
          student={studentRow}
        />
      )}
    </div>
  )
}
