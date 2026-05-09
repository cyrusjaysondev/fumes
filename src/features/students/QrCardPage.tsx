import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { QrCode } from '@/components/ui/QrCode'
import { supabase } from '@/lib/supabase'
import { buildQrPayload, fullName } from '@/lib/student'

interface CardRow {
  id: string
  lrn: string
  first_name: string
  middle_name: string | null
  last_name: string
  suffix: string | null
  sex: 'male' | 'female'
  grade_level_name: string | null
  section_name: string | null
}

export function QrCardPage() {
  const { id } = useParams<{ id: string }>()
  const [row, setRow] = useState<CardRow | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    supabase
      .from('v_student_with_section')
      .select(
        'id, lrn, first_name, middle_name, last_name, suffix, sex, grade_level_name, section_name',
      )
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else setRow(data as CardRow)
      })
  }, [id])

  useEffect(() => {
    if (row) {
      // Auto-trigger print dialog after a short delay so the QR has time to render
      const t = setTimeout(() => window.print(), 400)
      return () => clearTimeout(t)
    }
  }, [row])

  if (error) {
    return <div className="p-8 text-sm text-red-700">{error}</div>
  }
  if (!row) {
    return <div className="p-8 text-sm text-slate-500">Loading…</div>
  }

  const payload = buildQrPayload(row.lrn, row.id)

  return (
    <div className="min-h-screen grid place-items-center bg-white p-8 print:p-0">
      <style>{`
        @media print {
          @page { size: A6 landscape; margin: 6mm; }
          body { background: white; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="border-2 border-slate-300 rounded-2xl p-8 max-w-md w-full text-center print:border print:rounded-none">
        <p className="text-[10px] uppercase tracking-widest text-slate-500">
          Francisco Ubay Memorial Elementary School
        </p>
        <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-4">
          Feeding Program — Student Card
        </p>
        <QrCode value={payload} size={200} className="mx-auto" />
        <h1 className="mt-5 text-xl font-semibold text-slate-900">
          {fullName(row)}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {row.grade_level_name ?? '—'}
          {row.section_name ? ` · ${row.section_name}` : ''}
        </p>
        <p className="mt-4 font-mono text-xs text-slate-700">LRN {row.lrn}</p>
      </div>
      <button
        type="button"
        onClick={() => window.print()}
        className="no-print mt-4 text-sm text-slate-500 hover:text-slate-700 underline"
      >
        Print again
      </button>
    </div>
  )
}
