import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  Boxes,
  BarChart3,
  LogOut,
  ShieldCheck,
  UserCog,
  CalendarRange,
  School,
  Repeat,
  History,
  HelpCircle,
  Menu,
  X,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { useAuth } from '@/features/auth/AuthContext'
import type { UserRole } from '@/types'
import { cn } from '@/lib/cn'
import { useTranslation } from '@/lib/i18n'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { LocaleToggle } from '@/components/ui/LocaleToggle'
import { Logo } from '@/components/ui/Logo'

interface NavItem {
  to: string
  label: string
  /** Translation key — falls back to `label` when missing. */
  i18n?: string
  icon: ComponentType<{ className?: string }>
  end?: boolean
  roles: UserRole[]
}

interface NavSection {
  label?: string
  i18n?: string
  items: NavItem[]
  roles?: UserRole[]
}

const allRoles: UserRole[] = ['school_head', 'coordinator', 'teacher']

const sections: NavSection[] = [
  {
    items: [
      { to: '/', label: 'Dashboard', i18n: 'common.dashboard', icon: LayoutDashboard, end: true, roles: allRoles },
      { to: '/students', label: 'Students', i18n: 'common.students', icon: Users, roles: allRoles },
      { to: '/attendance', label: 'Attendance', i18n: 'common.attendance', icon: ClipboardCheck, roles: allRoles },
      { to: '/inventory', label: 'Inventory', i18n: 'common.inventory', icon: Boxes, roles: ['school_head', 'coordinator'] },
      { to: '/reports', label: 'Reports', i18n: 'common.reports', icon: BarChart3, roles: ['school_head', 'coordinator'] },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/admin/users', label: 'Users', icon: ShieldCheck, roles: ['school_head'] },
      {
        to: '/admin/school-years',
        label: 'School Years',
        icon: CalendarRange,
        roles: ['school_head', 'coordinator'],
      },
      {
        to: '/admin/sections',
        label: 'Sections',
        icon: School,
        roles: ['school_head', 'coordinator'],
      },
      {
        to: '/admin/feeding-cycles',
        label: 'Feeding Cycles',
        icon: Repeat,
        roles: ['school_head', 'coordinator'],
      },
      {
        to: '/admin/activity',
        label: 'Activity Logs',
        icon: History,
        roles: ['school_head'],
      },
    ],
  },
]

const roleLabel: Record<UserRole, string> = {
  school_head: 'School Head',
  coordinator: 'Coordinator',
  teacher: 'Teacher',
}

const roleBadge: Record<UserRole, string> = {
  school_head: 'bg-blue-100 text-blue-700',
  coordinator: 'bg-emerald-100 text-emerald-700',
  teacher: 'bg-amber-100 text-amber-700',
}

/**
 * Tailwind `md` breakpoint = 768px. Below this, the sidebar is an
 * off-canvas drawer; at/above, it's a sticky in-flow column.
 */
const MD_BREAKPOINT = 768

export function AppLayout() {
  const { profile, signOut } = useAuth()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  const [drawerOpen, setDrawerOpen] = useState(false)

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  const openDrawer = useCallback(() => setDrawerOpen(true), [])

  const handleSignOut = useCallback(async () => {
    await signOut()
    navigate('/login', { replace: true })
  }, [signOut, navigate])

  // Filter nav once per profile change instead of every render.
  const visibleSections = useMemo(() => {
    if (!profile) return []
    return sections
      .filter((s) => !s.roles || s.roles.includes(profile.role))
      .map((s) => ({
        ...s,
        items: s.items.filter((item) => item.roles.includes(profile.role)),
      }))
      .filter((s) => s.items.length > 0)
  }, [profile])

  // Avatar initials — recompute only when name changes.
  const initials = useMemo(() => {
    if (!profile?.full_name) return '·'
    return (
      profile.full_name
        .split(' ')
        .map((p) => p[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('') || '·'
    )
  }, [profile])

  // Close the mobile drawer when the route changes — derived from the
  // pathname during render (avoids a setState-in-effect cascade).
  const [trackedPath, setTrackedPath] = useState(location.pathname)
  if (location.pathname !== trackedPath) {
    setTrackedPath(location.pathname)
    if (drawerOpen) setDrawerOpen(false)
  }

  // Close drawer on viewport resize past the md breakpoint so users who
  // rotate their device or resize a window don't see a stuck overlay.
  useEffect(() => {
    if (typeof window === 'undefined') return
    function onResize() {
      if (window.innerWidth >= MD_BREAKPOINT) setDrawerOpen(false)
    }
    window.addEventListener('resize', onResize, { passive: true })
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Escape closes the drawer; only listen while open.
  useEffect(() => {
    if (!drawerOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  // Lock body scroll while the drawer is open on mobile.
  useEffect(() => {
    if (!drawerOpen) return
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = original
    }
  }, [drawerOpen])

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile backdrop. Stays mounted so opacity transitions cleanly. */}
      <div
        onClick={closeDrawer}
        aria-hidden={!drawerOpen}
        className={cn(
          'md:hidden fixed inset-0 z-40 bg-slate-900/50 transition-opacity duration-200',
          drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      {/* Sidebar — fixed off-canvas on mobile, sticky in-flow on md+. */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          // Mobile: fixed drawer
          'fixed top-0 left-0 z-50 h-dvh w-72 -translate-x-full',
          // Desktop: sticky column inside flex flow
          'md:sticky md:top-0 md:h-screen md:w-64 md:translate-x-0 md:z-auto',
          // Common
          'shrink-0 border-r border-slate-200 bg-white flex flex-col',
          'motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out will-change-transform',
          drawerOpen && 'translate-x-0 shadow-2xl',
        )}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Logo size={36} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 leading-tight truncate">
                FUMES SBFP
              </p>
              <p className="text-xs text-slate-500 leading-tight truncate">
                Feeding Monitor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-100"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 min-h-0 p-3 space-y-4 overflow-y-auto overscroll-contain">
          {visibleSections.map((section, i) => (
            <div key={section.label ?? i}>
              {section.label && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.label}
                </p>
              )}
              <div className="space-y-1">
                {section.items.map(({ to, label, i18n, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 md:py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-brand-50 text-brand-700 font-medium'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{i18n ? t(i18n, label) : label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer — always pinned: Help & Guide, Profile, Sign out. */}
        <div className="border-t border-slate-200 p-3 shrink-0 bg-white pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <NavLink
            to="/help"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 rounded-lg px-3 py-2 text-sm mb-1 transition-colors',
                isActive
                  ? 'bg-brand-50 text-brand-700 font-medium'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )
            }
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('common.help', 'Help & Guide')}</span>
          </NavLink>
          <NavLink
            to="/profile"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2 rounded-lg px-2 py-2 transition-colors',
                isActive ? 'bg-slate-100' : 'hover:bg-slate-50',
              )
            }
          >
            <div className="h-8 w-8 rounded-full bg-brand-600 text-white grid place-items-center text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900 truncate">
                {profile?.full_name ?? 'Loading…'}
              </p>
              {profile && (
                <span
                  className={cn(
                    'inline-flex rounded-full px-1.5 py-0 text-[10px] font-medium',
                    roleBadge[profile.role],
                  )}
                >
                  {roleLabel[profile.role]}
                </span>
              )}
            </div>
            <UserCog className="h-4 w-4 text-slate-400 shrink-0" />
          </NavLink>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-1 w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-100"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('auth.signOut', 'Sign out')}</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col">
        <TopBar drawerOpen={drawerOpen} onOpenDrawer={openDrawer} />
        <div className="flex-1 min-w-0">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

/**
 * Top app bar. Memoized so opening/closing the drawer doesn't force a
 * re-render of `LocaleToggle` and `NotificationBell` (the bell subscribes
 * to a query that we don't want to re-trigger on every nav).
 */
const TopBar = memo(function TopBar({
  drawerOpen,
  onOpenDrawer,
}: {
  drawerOpen: boolean
  onOpenDrawer: () => void
}) {
  return (
    <header className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 md:px-6 h-14 md:h-12 border-b border-slate-200 bg-white sticky top-0 z-30">
      <button
        type="button"
        onClick={onOpenDrawer}
        className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-100"
        aria-label="Open menu"
        aria-expanded={drawerOpen}
        aria-controls="primary-navigation"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="md:hidden flex items-center gap-2 min-w-0">
        <Logo size={28} />
        <p className="text-sm font-semibold text-slate-900 truncate">
          FUMES SBFP
        </p>
      </div>
      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <LocaleToggle />
        <NotificationBell />
      </div>
    </header>
  )
})
