import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import { downloadXlsx } from '@/lib/reports'
import { ReportToolbar } from './ReportToolbar'
import { ReportPrintShell } from './ReportPrintShell'

interface SessionRow {
  id: string
  session_date: string
  meal_type: 'breakfast' | 'lunch' | 'snack'
  attendance_count: number
}

interface ConsumptionAgg {
  item_name: string
  unit: string
  quantity: number
}

function defaultMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function monthBounds(monthIso: string) {
  const [y, m] = monthIso.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1))
  const last = new Date(Date.UTC(y, m, 0))
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
  }
}

export function SbfpForm3Page() {
  return <Form3Inner />
}
export function SbfpForm3PrintPage() {
  return <Form3Inner print />
}

function Form3Inner({ print = false }: { print?: boolean }) {
  const [params] = useSearchParams()
  const [month, setMonth] = useState(params.get('month') ?? defaultMonth())
  const [sessions, setSessions] = useState<SessionRow[]>([])
  const [consumption, setConsumption] = useState<ConsumptionAgg[]>([])
  const [activeStudents, setActiveStudents] = useState(0)
  const [progress, setProgress] = useState({
    improved: 0,
    same: 0,
    declined: 0,
    no_endline: 0,
  })
  const [loading, setLoading] = useState(true)

  const { start, end } = useMemo(() => monthBounds(month), [month])

  const refresh = useCallback(async () => {
    setLoading(true)
    const [sess, cons, studs, prog] = await Promise.all([
      supabase
        .from('feeding_sessions')
        .select('id, session_date, meal_type, attendance_records(count)')
        .gte('session_date', start)
        .lte('session_date', end)
        .order('session_date'),
      supabase
        .from('stock_movements')
        .select('quantity, inventory_items(name, unit)')
        .eq('movement_type', 'consumption')
        .gte('created_at', start + 'T00:00:00Z')
        .lte('created_at', end + 'T23:59:59Z'),
      supabase
        .from('students')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'active'),
      supabase
        .from('v_cycle_nutrition_progress')
        .select('pre_status, post_status'),
    ])

    setSessions(
      (sess.data ?? []).map((s) => ({
        id: s.id,
        session_date: s.session_date,
        meal_type: s.meal_type,
        attendance_count:
          (s.attendance_records as Array<{ count: number }> | null)?.[0]?.count ??
          0,
      })),
    )

    const m = new Map<string, ConsumptionAgg>()
    for (const r of cons.data ?? []) {
      const it = r.inventory_items as unknown as { name: string; unit: string } | null
      if (!it) continue
      const key = it.name
      const cur = m.get(key) ?? { item_name: key, unit: it.unit, quantity: 0 }
      cur.quantity += -Number(r.quantity)
      m.set(key, cur)
    }
    setConsumption(
      Array.from(m.values()).sort((a, b) => b.quantity - a.quantity),
    )

    setActiveStudents(studs.count ?? 0)

    const sevRank: Record<string, number> = {
      severely_wasted: 0,
      wasted: 1,
      normal: 2,
      overweight: 1,
      obese: 0,
    }
    let improved = 0
    let same = 0
    let declined = 0
    let no_endline = 0
    for (const r of prog.data ?? []) {
      if (!r.pre_status) continue
      if (!r.post_status) {
        no_endline++
        continue
      }
      const a = sevRank[r.pre_status] ?? 1
      const b = sevRank[r.post_status] ?? 1
      if (b > a) improved++
      else if (b < a) declined++
      else same++
    }
    setProgress({ improved, same, declined, no_endline })

    setLoading(false)
  }, [start, end])

  useEffect(() => {
    refresh()
  }, [refresh])

  const totalMeals = sessions.reduce((s, r) => s + r.attendance_count, 0)
  const sessionDays = new Set(sessions.map((s) => s.session_date)).size
  const avgDaily = sessionDays > 0 ? Math.round(totalMeals / sessionDays) : 0

  function exportXlsx() {
    downloadXlsx(`SBFP-Form-3-${month}.xlsx`, [
      {
        name: 'Summary',
        rows: [
          { Metric: 'Active beneficiaries', Value: activeStudents },
          { Metric: 'Feeding days', Value: sessionDays },
          { Metric: 'Total meals served', Value: totalMeals },
          { Metric: 'Average daily attendance', Value: avgDaily },
          { Metric: 'Improved (vs baseline)', Value: progress.improved },
          { Metric: 'No change', Value: progress.same },
          { Metric: 'Declined', Value: progress.declined },
          { Metric: 'No endline', Value: progress.no_endline },
        ],
      },
      {
        name: 'Sessions',
        rows: sessions.map((s, i) => ({
          No: i + 1,
          Date: s.session_date,
          Meal: s.meal_type,
          Attendees: s.attendance_count,
        })),
      },
      {
        name: 'Consumption',
        rows: consumption.map((c) => ({
          Item: c.item_name,
          Unit: c.unit,
          'Total consumed': c.quantity,
        })),
      },
    ])
  }

  const summary = (
    <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      <SummaryStat label="Beneficiaries" value={activeStudents} />
      <SummaryStat label="Feeding days" value={sessionDays} />
      <SummaryStat label="Total meals" value={totalMeals} />
      <SummaryStat label="Daily avg" value={avgDaily} />
    </section>
  )

  const progressTable = (
    <table className="w-full text-xs mb-6">
      <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wide text-slate-500">
        <tr>
          <th className="px-2 py-2 font-medium">Outcome (vs. baseline)</th>
          <th className="px-2 py-2 font-medium text-right">Students</th>
          <th className="px-2 py-2 font-medium text-right">% of cohort</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {[
          ['Improved (BMI status moved up)', progress.improved],
          ['No change', progress.same],
          ['Declined', progress.declined],
          ['No endline measurement yet', progress.no_endline],
        ].map(([label, n]) => {
          const total = activeStudents || 1
          return (
            <tr key={label as string}>
              <td className="px-2 py-1.5">{label}</td>
              <td className="px-2 py-1.5 text-right">{n as number}</td>
              <td className="px-2 py-1.5 text-right text-slate-500">
                {(((n as number) / total) * 100).toFixed(1)}%
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )

  const consumptionTable = (
    <table className="w-full text-xs">
      <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wide text-slate-500">
        <tr>
          <th className="px-2 py-2 font-medium">Item</th>
          <th className="px-2 py-2 font-medium">Unit</th>
          <th className="px-2 py-2 font-medium text-right">Total consumed</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {consumption.map((c) => (
          <tr key={c.item_name}>
            <td className="px-2 py-1.5">{c.item_name}</td>
            <td className="px-2 py-1.5 text-slate-500">{c.unit}</td>
            <td className="px-2 py-1.5 text-right font-medium">
              {c.quantity} {c.unit}
            </td>
          </tr>
        ))}
        {consumption.length === 0 && (
          <tr>
            <td colSpan={3} className="px-2 py-6 text-center text-slate-400">
              No consumption recorded this month.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )

  if (print) {
    return (
      <ReportPrintShell
        backTo={`/reports/sbfp-form-3?month=${month}`}
        title="SBFP Form 3 — Monthly Accomplishment Report"
        subtitle={`Reporting period: ${month}`}
        meta={
          <>
            <span><b>Generated:</b> {new Date().toLocaleDateString()}</span>
          </>
        }
      >
        {summary}
        <h3 className="text-xs uppercase tracking-wider text-slate-500 mb-2">
          Nutritional progress (cycle pre vs. post)
        </h3>
        {progressTable}
        <h3 className="text-xs uppercase tracking-wider text-slate-500 mb-2">
          Inventory consumption
        </h3>
        {consumptionTable}
      </ReportPrintShell>
    )
  }

  return (
    <div className="p-8 max-w-5xl">
      <Link
        to="/reports"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-3"
      >
        <ArrowLeft className="h-4 w-4" /> Back to reports
      </Link>
      <ReportToolbar
        title="SBFP Form 3 — Monthly Accomplishment Report"
        subtitle={`${month} · ${totalMeals} meals served on ${sessionDays} feeding days`}
        onExportXlsx={exportXlsx}
        printPath={`/reports/sbfp-form-3/print?month=${month}`}
        printDisabled={loading}
        exportDisabled={loading}
      />

      <div className="mb-4">
        <Input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="max-w-[200px]"
        />
      </div>

      {summary}

      <Section title="Nutritional progress (cycle pre vs. post)">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {progressTable}
        </div>
      </Section>

      <Section title="Inventory consumption">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {consumptionTable}
        </div>
      </Section>
    </div>
  )
}

function SummaryStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 mt-1">{value}</p>
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="mb-6">
      <h2 className="text-sm font-semibold text-slate-900 mb-2">{title}</h2>
      {children}
    </div>
  )
}
