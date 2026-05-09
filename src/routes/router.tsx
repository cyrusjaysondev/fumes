import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { RequireAuth } from '@/components/layout/RequireAuth'
import { RequireRole } from '@/components/layout/RequireRole'

const adminRoles = ['school_head', 'coordinator'] as const

// Eager — needed on the first render or extremely small
import { LoginPage } from '@/features/auth/LoginPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'

// Dashboard pulls in Recharts; lazy-load with the rest
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  })),
)

// Lazy — code-split per route to keep the initial bundle small
const UsersPage = lazy(() =>
  import('@/features/admin/UsersPage').then((m) => ({ default: m.UsersPage })),
)
const SchoolYearsPage = lazy(() =>
  import('@/features/admin/SchoolYearsPage').then((m) => ({
    default: m.SchoolYearsPage,
  })),
)
const SectionsPage = lazy(() =>
  import('@/features/admin/SectionsPage').then((m) => ({
    default: m.SectionsPage,
  })),
)
const FeedingCyclesPage = lazy(() =>
  import('@/features/admin/FeedingCyclesPage').then((m) => ({
    default: m.FeedingCyclesPage,
  })),
)
const ActivityLogsPage = lazy(() =>
  import('@/features/admin/ActivityLogsPage').then((m) => ({
    default: m.ActivityLogsPage,
  })),
)
const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({
    default: m.ProfilePage,
  })),
)
const StudentsPage = lazy(() =>
  import('@/features/students/StudentsPage').then((m) => ({
    default: m.StudentsPage,
  })),
)
const StudentDetailPage = lazy(() =>
  import('@/features/students/StudentDetailPage').then((m) => ({
    default: m.StudentDetailPage,
  })),
)
const ImportStudentsPage = lazy(() =>
  import('@/features/students/ImportStudentsPage').then((m) => ({
    default: m.ImportStudentsPage,
  })),
)
const QrCardPage = lazy(() =>
  import('@/features/students/QrCardPage').then((m) => ({
    default: m.QrCardPage,
  })),
)
const AttendancePage = lazy(() =>
  import('@/features/attendance/AttendancePage').then((m) => ({
    default: m.AttendancePage,
  })),
)
const SessionDetailPage = lazy(() =>
  import('@/features/attendance/SessionDetailPage').then((m) => ({
    default: m.SessionDetailPage,
  })),
)
const ScanPage = lazy(() =>
  import('@/features/attendance/ScanPage').then((m) => ({
    default: m.ScanPage,
  })),
)
const InventoryPage = lazy(() =>
  import('@/features/inventory/InventoryPage').then((m) => ({
    default: m.InventoryPage,
  })),
)
const ItemDetailPage = lazy(() =>
  import('@/features/inventory/ItemDetailPage').then((m) => ({
    default: m.ItemDetailPage,
  })),
)
const RecordDeliveryPage = lazy(() =>
  import('@/features/inventory/RecordDeliveryPage').then((m) => ({
    default: m.RecordDeliveryPage,
  })),
)
const DeliveriesPage = lazy(() =>
  import('@/features/inventory/DeliveriesPage').then((m) => ({
    default: m.DeliveriesPage,
  })),
)
const DeliveryDetailPage = lazy(() =>
  import('@/features/inventory/DeliveryDetailPage').then((m) => ({
    default: m.DeliveryDetailPage,
  })),
)
const NotificationsPage = lazy(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  })),
)
const ReportsPage = lazy(() =>
  import('@/features/reports/ReportsPage').then((m) => ({
    default: m.ReportsPage,
  })),
)
const SbfpForm1Page = lazy(() =>
  import('@/features/reports/SbfpForm1Page').then((m) => ({
    default: m.SbfpForm1Page,
  })),
)
const SbfpForm1PrintPage = lazy(() =>
  import('@/features/reports/SbfpForm1Page').then((m) => ({
    default: m.SbfpForm1PrintPage,
  })),
)
const SbfpForm2Page = lazy(() =>
  import('@/features/reports/SbfpForm2Page').then((m) => ({
    default: m.SbfpForm2Page,
  })),
)
const SbfpForm2PrintPage = lazy(() =>
  import('@/features/reports/SbfpForm2Page').then((m) => ({
    default: m.SbfpForm2PrintPage,
  })),
)
const SbfpForm3Page = lazy(() =>
  import('@/features/reports/SbfpForm3Page').then((m) => ({
    default: m.SbfpForm3Page,
  })),
)
const SbfpForm3PrintPage = lazy(() =>
  import('@/features/reports/SbfpForm3Page').then((m) => ({
    default: m.SbfpForm3PrintPage,
  })),
)
const ProgressPage = lazy(() =>
  import('@/features/reports/ProgressPage').then((m) => ({
    default: m.ProgressPage,
  })),
)
const ProgressPrintPage = lazy(() =>
  import('@/features/reports/ProgressPage').then((m) => ({
    default: m.ProgressPrintPage,
  })),
)
const HelpPage = lazy(() =>
  import('@/features/help/HelpPage').then((m) => ({ default: m.HelpPage })),
)

function RouteFallback() {
  return (
    <div className="p-8 text-sm text-slate-500">Loading…</div>
  )
}

function lazyEl(node: React.ReactNode) {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    path: '/students/:id/qr',
    element: <RequireAuth>{lazyEl(<QrCardPage />)}</RequireAuth>,
  },
  // Print routes — bare layout (no sidebar)
  {
    path: '/reports/sbfp-form-1/print',
    element: (
      <RequireAuth>
        <RequireRole roles={[...adminRoles]}>
          {lazyEl(<SbfpForm1PrintPage />)}
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: '/reports/sbfp-form-2/print',
    element: (
      <RequireAuth>
        <RequireRole roles={[...adminRoles]}>
          {lazyEl(<SbfpForm2PrintPage />)}
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: '/reports/sbfp-form-3/print',
    element: (
      <RequireAuth>
        <RequireRole roles={[...adminRoles]}>
          {lazyEl(<SbfpForm3PrintPage />)}
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: '/reports/progress/print',
    element: (
      <RequireAuth>
        <RequireRole roles={[...adminRoles]}>
          {lazyEl(<ProgressPrintPage />)}
        </RequireRole>
      </RequireAuth>
    ),
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: lazyEl(<DashboardPage />) },

      // Students
      { path: 'students', element: lazyEl(<StudentsPage />) },
      {
        path: 'students/import',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<ImportStudentsPage />)}
          </RequireRole>
        ),
      },
      { path: 'students/:id', element: lazyEl(<StudentDetailPage />) },

      // Attendance
      { path: 'attendance', element: lazyEl(<AttendancePage />) },
      { path: 'attendance/:id', element: lazyEl(<SessionDetailPage />) },
      { path: 'attendance/:id/scan', element: lazyEl(<ScanPage />) },

      // Inventory
      {
        path: 'inventory',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<InventoryPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'inventory/deliveries',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<DeliveriesPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'inventory/deliveries/new',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<RecordDeliveryPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'inventory/deliveries/:id',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<DeliveryDetailPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'inventory/:id',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<ItemDetailPage />)}
          </RequireRole>
        ),
      },

      // Reports
      {
        path: 'reports',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<ReportsPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'reports/sbfp-form-1',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<SbfpForm1Page />)}
          </RequireRole>
        ),
      },
      {
        path: 'reports/sbfp-form-2',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<SbfpForm2Page />)}
          </RequireRole>
        ),
      },
      {
        path: 'reports/sbfp-form-3',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<SbfpForm3Page />)}
          </RequireRole>
        ),
      },
      {
        path: 'reports/progress',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<ProgressPage />)}
          </RequireRole>
        ),
      },

      // Notifications
      { path: 'notifications', element: lazyEl(<NotificationsPage />) },

      // Profile
      { path: 'profile', element: lazyEl(<ProfilePage />) },

      // Help / user guide (any signed-in role)
      { path: 'help', element: lazyEl(<HelpPage />) },

      // Admin
      {
        path: 'admin/users',
        element: (
          <RequireRole roles={['school_head']}>{lazyEl(<UsersPage />)}</RequireRole>
        ),
      },
      {
        path: 'admin/school-years',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<SchoolYearsPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'admin/sections',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<SectionsPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'admin/feeding-cycles',
        element: (
          <RequireRole roles={[...adminRoles]}>
            {lazyEl(<FeedingCyclesPage />)}
          </RequireRole>
        ),
      },
      {
        path: 'admin/activity',
        element: (
          <RequireRole roles={['school_head']}>
            {lazyEl(<ActivityLogsPage />)}
          </RequireRole>
        ),
      },

      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
