import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'

interface Props {
  title: string
  subtitle?: string
  meta?: React.ReactNode
  children: React.ReactNode
  backTo: string
  autoPrint?: boolean
}

/**
 * A clean A4 print layout shared by every SBFP report.
 *
 * Print CSS hides the chrome and renders just the report body.
 * Use Cmd/Ctrl-P or the "Print" button → save as PDF for DepEd submission.
 */
export function ReportPrintShell({
  title,
  subtitle,
  meta,
  children,
  backTo,
  autoPrint = true,
}: Props) {
  useEffect(() => {
    if (!autoPrint) return
    const t = setTimeout(() => window.print(), 600)
    return () => clearTimeout(t)
  }, [autoPrint])

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          body { background: white; }
          .no-print { display: none !important; }
          .page-break { page-break-after: always; }
          .print-shadow { box-shadow: none !important; }
        }
      `}</style>

      <div className="no-print flex items-center justify-between px-6 py-3 bg-white border-b border-slate-200 sticky top-0 z-10">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to report
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 text-white px-3 py-1.5 text-sm font-medium hover:bg-brand-700"
        >
          <Printer className="h-4 w-4" />
          Print / Save as PDF
        </button>
      </div>

      <div className="mx-auto max-w-[210mm] my-6 print:my-0 px-6 print:px-0">
        <div className="bg-white p-8 print:p-0 rounded-xl print:rounded-none print-shadow shadow-sm">
          <header className="text-center mb-6">
            <p className="text-[10px] uppercase tracking-widest text-slate-500">
              Department of Education · Region IV-B (MIMAROPA)
            </p>
            <p className="text-[11px] tracking-wider text-slate-700 mt-0.5">
              Francisco Ubay Memorial Elementary School
            </p>
            <h1 className="mt-3 text-lg font-bold uppercase tracking-wide text-slate-900">
              {title}
            </h1>
            {subtitle && (
              <p className="text-sm text-slate-600 mt-0.5">{subtitle}</p>
            )}
            {meta && (
              <div className="mt-3 text-xs text-slate-700 flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
                {meta}
              </div>
            )}
          </header>

          {children}

          <footer className="mt-12 pt-6 border-t border-slate-200 grid grid-cols-2 gap-12 text-xs text-slate-700">
            <div>
              <p className="font-semibold">Prepared by:</p>
              <div className="mt-10 border-t border-slate-400 w-3/4 pt-1">
                School Nutrition Coordinator
              </div>
            </div>
            <div>
              <p className="font-semibold">Approved by:</p>
              <div className="mt-10 border-t border-slate-400 w-3/4 pt-1">
                School Head
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}
