import { Link } from 'react-router-dom'
import {
  FileText,
  ClipboardList,
  Calendar,
  TrendingUp,
  ChevronRight,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'

interface ReportLink {
  to: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  tag: string
}

const reports: ReportLink[] = [
  {
    to: '/reports/sbfp-form-1',
    title: 'SBFP Form 1',
    description:
      'Master List of Beneficiaries — names, LRN, baseline BMI, classification.',
    icon: FileText,
    tag: 'Master list',
  },
  {
    to: '/reports/sbfp-form-2',
    title: 'SBFP Form 2',
    description:
      'Daily Feeding Attendance Sheet — per section, per week.',
    icon: Calendar,
    tag: 'Daily attendance',
  },
  {
    to: '/reports/sbfp-form-3',
    title: 'SBFP Form 3',
    description:
      'Monthly Accomplishment Report — meals served + nutrition movement.',
    icon: ClipboardList,
    tag: 'Monthly summary',
  },
  {
    to: '/reports/progress',
    title: 'Pre / Mid / Post progress',
    description:
      'BMI-for-age comparison across the cycle; counts by status transition.',
    icon: TrendingUp,
    tag: 'Cycle outcomes',
  },
]

export function ReportsPage() {
  return (
    <div className="p-8 max-w-5xl">
      <PageHeader
        title="Reports"
        description="DepEd-compliant SBFP forms with print and Excel export."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {reports.map((r) => (
          <Link
            key={r.to}
            to={r.to}
            className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-brand-300 hover:shadow-sm transition"
          >
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-brand-50 text-brand-600 grid place-items-center shrink-0">
                <r.icon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {r.title}
                  </h2>
                  <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-brand-600 transition" />
                </div>
                <p className="mt-0.5 text-xs uppercase tracking-wide text-slate-400">
                  {r.tag}
                </p>
                <p className="mt-2 text-sm text-slate-500">{r.description}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
