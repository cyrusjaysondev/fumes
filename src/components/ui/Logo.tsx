import logoUrl from '@/assets/images/logo.png'
import { cn } from '@/lib/cn'

interface LogoProps {
  /** Pixel size of the rendered mark (square). Defaults to 36. */
  size?: number
  /** Optional extra classes for the wrapper. */
  className?: string
  /** When true, the image is decorative and hidden from screen readers. */
  decorative?: boolean
}

/**
 * FUMES brand mark. Renders the official school logo from
 * `src/assets/images/logo.png`, with a subtle white halo on tinted
 * backgrounds so the crest stays legible.
 */
export function Logo({ size = 36, className, decorative = false }: LogoProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-200/70 shadow-sm',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img
        src={logoUrl}
        alt={decorative ? '' : 'FUMES — Francisco Ubay Memorial Elementary School'}
        aria-hidden={decorative || undefined}
        width={size}
        height={size}
        draggable={false}
        className="h-full w-full object-contain p-0.5 select-none"
      />
    </span>
  )
}
