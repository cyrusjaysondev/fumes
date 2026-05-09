/**
 * Translation dictionary. Add keys lazily — `t()` falls back to the key if
 * a translation is missing for a given locale.
 */
export const locales = ['en', 'tl'] as const
export type Locale = (typeof locales)[number]

export const localeLabels: Record<Locale, string> = {
  en: 'English',
  tl: 'Filipino',
}

type Dict = Record<string, string>

const en: Dict = {
  // Auth
  'auth.signIn': 'Sign in',
  'auth.signOut': 'Sign out',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.forgot': 'Forgot?',
  'auth.welcomeBack': 'Welcome back',

  // Common
  'common.dashboard': 'Dashboard',
  'common.students': 'Students',
  'common.attendance': 'Attendance',
  'common.inventory': 'Inventory',
  'common.reports': 'Reports',
  'common.notifications': 'Notifications',
  'common.profile': 'Profile',
  'common.cancel': 'Cancel',
  'common.save': 'Save',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.create': 'Create',
  'common.search': 'Search',
  'common.loading': 'Loading…',

  // Roles
  'role.school_head': 'School Head',
  'role.coordinator': 'Coordinator',
  'role.teacher': 'Teacher',

  // Nutritional status
  'nutrition.severely_wasted': 'Severely Wasted',
  'nutrition.wasted': 'Wasted',
  'nutrition.normal': 'Normal',
  'nutrition.overweight': 'Overweight',
  'nutrition.obese': 'Obese',

  // Attendance
  'attendance.scan': 'Scan',
  'attendance.openScanner': 'Open scanner',
  'attendance.online': 'Online',
  'attendance.offline': 'Offline',
  'attendance.pendingSync': 'Pending sync',
  'attendance.manualEntry': 'Manual entry',
}

const tl: Dict = {
  'auth.signIn': 'Mag-sign in',
  'auth.signOut': 'Mag-sign out',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.forgot': 'Nakalimutan?',
  'auth.welcomeBack': 'Maligayang pagbabalik',

  'common.dashboard': 'Dashboard',
  'common.students': 'Mga Mag-aaral',
  'common.attendance': 'Pagdalo',
  'common.inventory': 'Imbentaryo',
  'common.reports': 'Mga Ulat',
  'common.notifications': 'Mga Abiso',
  'common.profile': 'Profile',
  'common.cancel': 'Kanselahin',
  'common.save': 'I-save',
  'common.delete': 'Burahin',
  'common.edit': 'I-edit',
  'common.create': 'Lumikha',
  'common.search': 'Maghanap',
  'common.loading': 'Naglo-load…',

  'role.school_head': 'Punong Guro',
  'role.coordinator': 'Coordinator',
  'role.teacher': 'Guro',

  'nutrition.severely_wasted': 'Malubhang Payat',
  'nutrition.wasted': 'Payat',
  'nutrition.normal': 'Normal',
  'nutrition.overweight': 'Sobra sa Timbang',
  'nutrition.obese': 'Obese',

  'attendance.scan': 'I-scan',
  'attendance.openScanner': 'Buksan ang scanner',
  'attendance.online': 'Online',
  'attendance.offline': 'Offline',
  'attendance.pendingSync': 'Naghihintay sa sync',
  'attendance.manualEntry': 'Manwal na pagpasok',
}

export const dictionaries: Record<Locale, Dict> = { en, tl }
