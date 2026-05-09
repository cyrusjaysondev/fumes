import { Languages } from 'lucide-react'
import { useTranslation, locales, localeLabels } from '@/lib/i18n'
import { cn } from '@/lib/cn'

export function LocaleToggle() {
  const { locale, setLocale } = useTranslation()
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
      <Languages className="h-3.5 w-3.5 text-slate-400 ml-1.5" />
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          className={cn(
            'rounded-md px-2 py-0.5 text-[11px] font-medium transition',
            locale === l
              ? 'bg-brand-600 text-white'
              : 'text-slate-600 hover:bg-slate-50',
          )}
          aria-pressed={locale === l}
        >
          {localeLabels[l]}
        </button>
      ))}
    </div>
  )
}
