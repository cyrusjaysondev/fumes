import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Boxes,
  ClipboardCheck,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from './AuthContext'
import { Logo } from '@/components/ui/Logo'
import { LocaleToggle } from '@/components/ui/LocaleToggle'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/cn'

const features = [
  {
    icon: ClipboardCheck,
    title: 'QR-based attendance',
    body: 'Scan beneficiaries in seconds — works offline and syncs when WiFi returns.',
  },
  {
    icon: HeartPulse,
    title: 'Nutrition tracking',
    body: 'Auto-classify BMI by age and sex; compare pre, mid, and post-feeding outcomes.',
  },
  {
    icon: Boxes,
    title: 'Inventory & deliveries',
    body: 'Stock-in, consumption, and low-stock alerts straight from the feeding session.',
  },
  {
    icon: BarChart3,
    title: 'DepEd-ready reports',
    body: 'SBFP Forms 1, 2, and 3 generated as PDF or Excel in one click.',
  },
] as const

export function LoginPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const { t } = useTranslation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const { error: err } = await signIn(email, password)
    setSubmitting(false)
    if (err) {
      setError(err)
      return
    }
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Two-column layout. Hero collapses below md so the form stays primary on phones. */}
      <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
        {/* ───────── Hero / brand panel ───────── */}
        <aside
          aria-hidden="true"
          className="relative hidden lg:flex flex-col justify-between overflow-hidden p-10 xl:p-14 text-white"
          style={{
            background:
              'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 35%, #2563eb 70%, #3b82f6 100%)',
          }}
        >
          {/* Decorative glow blobs */}
          <div
            className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-cyan-300/20 blur-3xl"
            aria-hidden="true"
          />
          {/* Subtle dotted grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
            aria-hidden="true"
          />

          <div className="relative">
            <div className="flex items-center gap-3">
              <Logo size={56} className="ring-white/30" />
              <div className="leading-tight">
                <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/70">
                  FUMES · DepEd
                </p>
                <p className="text-lg font-semibold">SBFP Monitoring</p>
              </div>
            </div>

            <h1 className="mt-12 text-4xl xl:text-5xl font-bold leading-tight tracking-tight">
              School-Based Feeding,
              <br />
              <span className="text-cyan-200">measured with care.</span>
            </h1>
            <p className="mt-5 max-w-md text-base text-white/80">
              The official monitoring system for Francisco Ubay Memorial
              Elementary School — track every beneficiary's nutrition journey
              from baseline to graduation.
            </p>
          </div>

          <div className="relative">
            <ul className="grid grid-cols-2 gap-4 max-w-xl">
              {features.map((f) => (
                <li
                  key={f.title}
                  className="rounded-xl border border-white/15 bg-white/[0.07] p-4 backdrop-blur-sm"
                >
                  <f.icon className="h-5 w-5 text-cyan-200" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-white">
                    {f.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">
                    {f.body}
                  </p>
                </li>
              ))}
            </ul>

            <p className="mt-10 text-xs text-white/60">
              © {new Date().getFullYear()} Francisco Ubay Memorial Elementary
              School · Capstone deliverable
            </p>
          </div>
        </aside>

        {/* ───────── Login form panel ───────── */}
        <section className="relative flex flex-col">
          {/* Top utility bar — locale toggle visible on every breakpoint */}
          <div className="flex items-center justify-between gap-3 px-6 sm:px-10 py-4">
            {/* Compact brand for mobile (hero is hidden) */}
            <Link
              to="/login"
              className="flex items-center gap-2 lg:invisible"
              aria-label="FUMES SBFP home"
            >
              <Logo size={32} />
              <span className="text-sm font-semibold tracking-tight">
                FUMES SBFP
              </span>
            </Link>
            <LocaleToggle />
          </div>

          <div className="flex flex-1 items-center justify-center px-6 sm:px-10 pb-10">
            <div className="w-full max-w-md">
              {/* Mobile-only hero badge so the logo is always visible */}
              <div className="mb-8 text-center lg:text-left">
                <span className="lg:hidden inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-100">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Secure school portal
                </span>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                  {t('auth.welcomeBack', 'Welcome back')}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Sign in to continue managing the feeding program.
                </p>
              </div>

              <form
                onSubmit={onSubmit}
                noValidate
                className="space-y-5"
                aria-describedby={error ? 'login-error' : undefined}
              >
                {/* Email */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    {t('auth.email', 'Email')}
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (error) setError(null)
                      }}
                      placeholder="you@school.local"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      {t('auth.password', 'Password')}
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-medium text-brand-600 hover:text-brand-700"
                    >
                      {t('auth.forgot', 'Forgot?')}
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value)
                        if (error) setError(null)
                      }}
                      placeholder="Enter your password"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      aria-pressed={showPassword}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Inline error */}
                {error && (
                  <div
                    id="login-error"
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white"
                    >
                      !
                    </span>
                    <span className="flex-1">{error}</span>
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={submitting}
                  className={cn(
                    'group relative inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition',
                    'hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-100',
                    'disabled:cursor-not-allowed disabled:bg-brand-300',
                  )}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in…
                    </>
                  ) : (
                    <>
                      {t('auth.signIn', 'Sign in')}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>

                {/* Reassurance line */}
                <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Protected by row-level security · Your data stays in school.
                </p>
              </form>

              <div className="mt-10 border-t border-slate-200 pt-6">
                <p className="text-center text-xs text-slate-500">
                  Need an account? Ask the{' '}
                  <span className="font-medium text-slate-700">
                    School Head
                  </span>{' '}
                  to invite you.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
