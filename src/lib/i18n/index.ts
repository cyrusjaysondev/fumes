import { createContext, useContext, useEffect, useState } from 'react'
import { dictionaries, locales, type Locale } from './dictionaries'

const STORAGE_KEY = 'fumes:locale'

interface I18nState {
  locale: Locale
  setLocale: (l: Locale) => void
  t: (key: string, fallback?: string) => string
}

export const I18nContext = createContext<I18nState | null>(null)

export function readLocale(): Locale {
  if (typeof window === 'undefined') return 'en'
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === 'tl' || stored === 'en') return stored
  const nav = (navigator?.language ?? 'en').toLowerCase()
  return nav.startsWith('tl') || nav.startsWith('fil') ? 'tl' : 'en'
}

export function useI18nState(): I18nState {
  const [locale, setLocaleState] = useState<Locale>(readLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = (l: Locale) => {
    if (!locales.includes(l)) return
    window.localStorage.setItem(STORAGE_KEY, l)
    setLocaleState(l)
  }

  const t = (key: string, fallback?: string) =>
    dictionaries[locale][key] ?? fallback ?? key

  return { locale, setLocale, t }
}

export function useTranslation() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useTranslation must be used inside <I18nProvider>')
  return ctx
}

export type { Locale } from './dictionaries'
export { localeLabels, locales } from './dictionaries'
