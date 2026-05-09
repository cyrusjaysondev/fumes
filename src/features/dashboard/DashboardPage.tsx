import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  ClipboardCheck,
  Boxes,
  Bell,
  TrendingUp,
} from 'lucide-react'
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts'
import { PageHeader } from '@/components/layout/PageHeader'
import { Select } from '@/components/ui/Input'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthContext'
import { NUTRITION_COLORS, nutritionalStatusCounts } from '@/lib/reports'
import type { FeedingCycle, GradeLevel, Section } from '@/types'

interface DashboardData {
  activeStudents: number
  todayAttendance: number
  lowStockItems: number
  unreadNotifications: number
  nutritionDonut: Array<{ name: string; value: number }>
  attendanceTrend: Array<{ date: string; attendees: number }>
  topConsumed: Array<{ item: string; quantity: number; unit: string }>
}

export function DashboardPage() {
  const { profile, user } = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  // FR-7.2 — filterable by section + cycle
  const [cycles, setCycles] = useState<FeedingCycle[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [grades, setGrades] = useState<GradeLevel[]>([])
  const [cycleId, setCycleId] = useState<string>('')
  const [sectionId, setSectionId] = useState<string>('')

  // Load filter options once
  useEffect(() => {
    Promise.all([
      supabase
        .from('feeding_cycles')
        .select('*')
        .order('start_date', { ascending: false }),
      supabase.from('sections').select('*').order('grade_level_id').order('name'),
      supabase.from('grade_levels').select('*').order('order_index'),
    ]).then(([c, s, g]) => {
      if (c.data) {
        setCycles(c.data)
        const active = c.data.find((x) => x.status === 'active')
        if (active) setCycleId(active.id)
      }
      if (s.data) setSections(s.data)
      if (g.data) setGrades(g.data)
    })
  }, [])

  const refresh = useCallback(async () => {
    if (!user) return
    setLoading(true)

    const today = new Date().toISOString().slice(0, 10)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000)
      .toISOString()
      .slice(0, 10)

    let studsQ = supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'active')
    if (sectionId) studsQ = studsQ.eq('section_id', sectionId)

    let todaysQ = supabase
      .from('attendance_records')
      .select('feeding_sessions!inner(session_date, cycle_id)', {
        count: 'exact',
        head: true,
      })
      .eq('feeding_sessions.session_date', today)
    if (cycleId) todaysQ = todaysQ.eq('feeding_sessions.cycle_id', cycleId)

    let nutritionQ = supabase
      .from('v_student_latest_health')
      .select('nutritional_status, section_id')
    if (sectionId) nutritionQ = nutritionQ.eq('section_id', sectionId)

    let sessionsQ = supabase
      .from('feeding_sessions')
      .select('session_date, attendance_records(count)')
      .gte('session_date', thirtyDaysAgo)
      .order('session_date')
    if (cycleId) sessionsQ = sessionsQ.eq('cycle_id', cycleId)

    // Pull consumption via session_consumption so we can scope by cycle.
    let consumptionQ = supabase
      .from('session_consumption')
      .select(
        'quantity_used, inventory_items!inner(name, unit), feeding_sessions!inner(session_date, cycle_id)',
      )
      .gte('feeding_sessions.session_date', thirtyDaysAgo)
    if (cycleId) consumptionQ = consumptionQ.eq('feeding_sessions.cycle_id', cycleId)

    const [studs, todays, lowStock, notifs, nutrition, sessions, consumption] =
      await Promise.all([
        studsQ,
        todaysQ,
        supabase
          .from('v_inventory_status')
          .select('id', { count: 'exact', head: true })
          .in('stock_status', ['low', 'out_of_stock']),
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .or(`user_id.eq.${user.id},user_id.is.null`)
          .eq('is_read', false),
        nutritionQ,
        sessionsQ,
        consumptionQ,
      ])

    // Aggregate attendance per day across all sessions
    const trendMap = new Map<string, number>()
    for (const s of sessions.data ?? []) {
      const date = s.session_date
      const cnt =
        (s.attendance_records as Array<{ count: number }> | null)?.[0]?.count ??
        0
      trendMap.set(date, (trendMap.get(date) ?? 0) + cnt)
    }
    const attendanceTrend = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, attendees]) => ({
        date: date.slice(5), // MM-DD
        attendees,
      }))

    // Top 5 most-consumed items
    const consumeMap = new Map<string, { qty: number; unit: string }>()
    for (const m of consumption.data ?? []) {
      const item = m.inventory_items as unknown as {
        name: string
        unit: string
      } | null
      if (!item) continue
      const cur = consumeMap.get(item.name) ?? { qty: 0, unit: item.unit }
      cur.qty += Number(m.quantity_used)
      consumeMap.set(item.name, cur)
    }
    const topConsumed = Array.from(consumeMap.entries())
      .sort(([, a], [, b]) => b.qty - a.qty)
      .slice(0, 5)
      .map(([item, v]) => ({
        item,
        quantity: Math.round(v.qty * 100) / 100,
        unit: v.unit,
      }))

    setData({
      activeStudents: studs.count ?? 0,
      todayAttendance: todays.count ?? 0,
      lowStockItems: lowStock.count ?? 0,
      unreadNotifications: notifs.count ?? 0,
      nutritionDonut: nutritionalStatusCounts(nutrition.data ?? []),
      attendanceTrend,
      topConsumed,
    })
    setLoading(false)
  }, [user, cycleId, sectionId])

  useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <div className="p-8">
      <PageHeader
        title={`Welcome back${profile?.full_name ? ', ' + profile.full_name.split(' ')[0] : ''}`}
        description="Francisco Ubay Memorial ES — School-Based Feeding Program."
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs uppercase tracking-wider text-slate-500">
          Filters
        </span>
        <Select
          value={cycleId}
          onChange={(e) => setCycleId(e.target.value)}
          className="w-auto max-w-xs"
        >
          <option value="">All cycles</option>
          {cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.status})
            </option>
          ))}
        </Select>
        <Select
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          className="w-auto max-w-xs"
        >
          <option value="">All sections</option>
          {sections.map((s) => {
            const g = grades.find((x) => x.id === s.grade_level_id)
            return (
              <option key={s.id} value={s.id}>
                {g?.name ?? '—'} · {s.name}
              </option>
            )
          })}
        </Select>
        {(cycleId || sectionId) && (
          <button
            type="button"
            onClick={() => {
              setCycleId('')
              setSectionId('')
            }}
            className="text-xs text-slate-500 hover:text-slate-700 underline"
          >
            Clear
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard
          label="Active beneficiaries"
          value={data?.activeStudents ?? '—'}
          icon={Users}
          to="/students"
          loading={loading}
          tone="blue"
        />
        <KpiCard
          label="Today's attendance"
          value={data?.todayAttendance ?? '—'}
          icon={ClipboardCheck}
          to="/attendance"
          loading={loading}
          tone="green"
        />
        <KpiCard
          label="Low-stock items"
          value={data?.lowStockItems ?? '—'}
          icon={Boxes}
          to="/inventory"
          loading={loading}
          tone={data && data.lowStockItems > 0 ? 'amber' : 'slate'}
        />
        <KpiCard
          label="Open notifications"
          value={data?.unreadNotifications ?? '—'}
          icon={Bell}
          to="/notifications"
          loading={loading}
          tone={data && data.unreadNotifications > 0 ? 'red' : 'slate'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard
          title="Nutritional status"
          subtitle="Latest classification per active beneficiary"
        >
          {data && data.nutritionDonut.some((d) => d.value > 0) ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={data.nutritionDonut.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {data.nutritionDonut.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={NUTRITION_COLORS[entry.name] ?? '#94a3b8'}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend
                  wrapperStyle={{ fontSize: 11 }}
                  iconSize={8}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No health records yet." />
          )}
        </ChartCard>

        <ChartCard
          title="Attendance · last 30 days"
          subtitle="Total students present per day"
          className="lg:col-span-2"
        >
          {data && data.attendanceTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={data.attendanceTrend} margin={{ left: -16, right: 8 }}>
                <defs>
                  <linearGradient id="attClr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="attendees"
                  stroke="#2563eb"
                  fill="url(#attClr)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No attendance recorded in the last 30 days." />
          )}
        </ChartCard>

        <ChartCard
          title="Top consumed items"
          subtitle="Last 30 days, by quantity"
          className="lg:col-span-3"
        >
          {data && data.topConsumed.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.topConsumed} margin={{ left: -8, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="item" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  formatter={(value, _name, ctx) =>
                    `${value} ${(ctx.payload as { unit: string }).unit}`
                  }
                />
                <Bar
                  dataKey="quantity"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChart message="No consumption recorded in the last 30 days." />
          )}
        </ChartCard>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
        <TrendingUp className="h-5 w-5 text-brand-600" />
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-900">
            Generate DepEd-compliant reports
          </p>
          <p className="text-xs text-slate-500">
            SBFP Forms 1-3 + Pre/Mid/Post nutrition progress.
          </p>
        </div>
        <Link
          to="/reports"
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          Open Reports →
        </Link>
      </div>
    </div>
  )
}

function KpiCard({
  label,
  value,
  icon: Icon,
  to,
  tone,
  loading,
}: {
  label: string
  value: number | string
  icon: React.ComponentType<{ className?: string }>
  to: string
  tone: 'blue' | 'green' | 'amber' | 'red' | 'slate'
  loading: boolean
}) {
  const colors: Record<typeof tone, string> = {
    blue: 'text-blue-600',
    green: 'text-emerald-600',
    amber: 'text-amber-600',
    red: 'text-red-600',
    slate: 'text-slate-400',
  }
  return (
    <Link
      to={to}
      className="rounded-2xl border border-slate-200 bg-white p-5 hover:shadow-sm transition-shadow"
    >
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-slate-500">{label}</p>
        <Icon className={`h-4 w-4 ${colors[tone]}`} />
      </div>
      <p className="text-3xl font-semibold text-slate-900">
        {loading ? <span className="text-slate-300">…</span> : value}
      </p>
    </Link>
  )
}

function ChartCard({
  title,
  subtitle,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 ${className}`}
    >
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="text-xs text-slate-500 mb-3">{subtitle}</p>}
      {children}
    </div>
  )
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-[240px] grid place-items-center text-sm text-slate-400">
      {message}
    </div>
  )
}
