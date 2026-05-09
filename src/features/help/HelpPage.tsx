import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Search,
  BookOpen,
  ListTree,
  Menu,
  X,
  ArrowUp,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import guideContent from '../../../USER_GUIDE.md?raw'
import { MermaidDiagram } from './MermaidDiagram'

interface TocEntry {
  id: string
  title: string
  level: 2 | 3
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

/**
 * Parse the markdown to extract a table of contents (h2 + h3 headings only).
 * Cheap regex pass — fine for our doc, no need for a full AST walk.
 */
function buildToc(md: string): TocEntry[] {
  const out: TocEntry[] = []
  const lines = md.split('\n')
  let inFence = false
  for (const line of lines) {
    if (/^```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m2 = /^##\s+(.+?)\s*$/.exec(line)
    if (m2) {
      out.push({ id: slugify(m2[1]), title: m2[1], level: 2 })
      continue
    }
    const m3 = /^###\s+(.+?)\s*$/.exec(line)
    if (m3) {
      out.push({ id: slugify(m3[1]), title: m3[1], level: 3 })
    }
  }
  return out
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

// ---------------------------------------------------------------------
// Markdown components — defined module-scope and memoised so ReactMarkdown
// doesn't re-instantiate them on every keystroke.
// ---------------------------------------------------------------------
type MdProps = { children?: React.ReactNode }

function getText(children: React.ReactNode): string {
  if (typeof children === 'string') return children
  if (Array.isArray(children)) return children.map(getText).join('')
  if (children && typeof children === 'object' && 'props' in children) {
    return getText((children as { props: { children?: React.ReactNode } }).props.children)
  }
  return ''
}

const markdownComponents = {
  h1: ({ children }: MdProps) => (
    <h1 id={slugify(getText(children))} className="text-3xl font-bold text-slate-900 mb-2 scroll-mt-24">
      {children}
    </h1>
  ),
  h2: ({ children }: MdProps) => (
    <h2
      id={slugify(getText(children))}
      className="text-2xl font-semibold text-slate-900 mt-12 mb-3 pt-6 border-t border-slate-200 scroll-mt-24"
    >
      {children}
    </h2>
  ),
  h3: ({ children }: MdProps) => (
    <h3
      id={slugify(getText(children))}
      className="text-lg font-semibold text-slate-900 mt-8 mb-2 scroll-mt-24"
    >
      {children}
    </h3>
  ),
  h4: ({ children }: MdProps) => (
    <h4 className="text-base font-semibold text-slate-800 mt-6 mb-2">{children}</h4>
  ),
  p: ({ children }: MdProps) => (
    <p className="text-slate-700 leading-relaxed my-3">{children}</p>
  ),
  a: ({ children, href }: MdProps & { href?: string }) => (
    <a
      href={href}
      className="text-brand-600 hover:text-brand-700 underline underline-offset-2"
      target={href?.startsWith('http') ? '_blank' : undefined}
      rel={href?.startsWith('http') ? 'noreferrer' : undefined}
    >
      {children}
    </a>
  ),
  ul: ({ children }: MdProps) => (
    <ul className="my-3 ml-5 list-disc space-y-1 text-slate-700">{children}</ul>
  ),
  ol: ({ children }: MdProps) => (
    <ol className="my-3 ml-5 list-decimal space-y-1 text-slate-700">{children}</ol>
  ),
  li: ({ children }: MdProps) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }: MdProps) => (
    <blockquote className="my-4 border-l-4 border-brand-300 bg-brand-50 px-4 py-2 text-slate-700">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-8 border-slate-200" />,
  table: ({ children }: MdProps) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }: MdProps) => (
    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
      {children}
    </thead>
  ),
  tbody: ({ children }: MdProps) => <tbody className="divide-y divide-slate-100">{children}</tbody>,
  th: ({ children }: MdProps) => <th className="px-3 py-2 font-medium">{children}</th>,
  td: ({ children }: MdProps) => <td className="px-3 py-2 align-top text-slate-700">{children}</td>,
  code: (props: { className?: string; children?: React.ReactNode }) => {
    const { className, children } = props
    const match = /language-(\w+)/.exec(className ?? '')
    const lang = match?.[1]
    const isInline = !className
    if (lang === 'mermaid') {
      return <MermaidDiagram chart={String(children).replace(/\n$/, '')} />
    }
    if (isInline) {
      return (
        <code className="rounded bg-slate-100 px-1 py-0.5 text-[0.875em] text-slate-800">
          {children}
        </code>
      )
    }
    return (
      <pre className="my-4 overflow-x-auto rounded-lg bg-slate-900 px-4 py-3 text-xs text-slate-100">
        <code>{children}</code>
      </pre>
    )
  },
  input: (props: { type?: string; checked?: boolean }) => {
    if (props.type === 'checkbox') {
      return (
        <input
          type="checkbox"
          disabled
          checked={props.checked ?? false}
          readOnly
          className="mr-1.5 h-3.5 w-3.5 rounded border-slate-300"
        />
      )
    }
    return <input {...props} />
  },
} as const

const remarkPlugins = [remarkGfm]

// MarkdownBody is memoised so re-renders triggered by unrelated state
// (e.g. scroll spy) don't re-walk the AST.
const MarkdownBody = memo(function MarkdownBody({ source }: { source: string }) {
  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} components={markdownComponents}>
      {source}
    </ReactMarkdown>
  )
})

// ---------------------------------------------------------------------
// HelpPage
// ---------------------------------------------------------------------
export function HelpPage() {
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounced(query, 200)
  const toc = useMemo(() => buildToc(guideContent), [])
  const searchRef = useRef<HTMLInputElement>(null)

  // Filter the markdown content so search highlights matching ## sections.
  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
    if (!q) return guideContent
    const sections = guideContent.split(/(?=^##\s)/m)
    const matches = sections.filter((s) => s.toLowerCase().includes(q))
    if (matches.length === 0) {
      return `# No results\n\nNothing matches **${debouncedQuery}** in the user guide.`
    }
    // Always keep the doc title so the page doesn't lose context.
    const intro = sections[0].startsWith('##') ? '' : sections[0]
    return [intro, ...matches.filter((s) => s !== intro)].join('\n')
  }, [debouncedQuery])

  // Scroll-spy: highlight current TOC entry as user scrolls.
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-20% 0px -70% 0px' },
    )
    document
      .querySelectorAll('.help-doc h2[id], .help-doc h3[id]')
      .forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [filtered])

  // Mobile TOC drawer
  const [tocOpen, setTocOpen] = useState(false)
  useEffect(() => {
    if (!tocOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTocOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [tocOpen])

  // Back-to-top button
  const [showTop, setShowTop] = useState(false)
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Keyboard shortcut: '/' focuses search, 'Esc' clears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable
      if (e.key === '/' && !isInput) {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key === 'Escape' && document.activeElement === searchRef.current) {
        setQuery('')
        searchRef.current?.blur()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Smooth-scroll TOC clicks (also closes the mobile drawer).
  const onTocClick = useCallback((id: string) => {
    setActive(id)
    setTocOpen(false)
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      // Update URL hash without jumping
      history.replaceState(null, '', `#${id}`)
    }
  }, [])

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <PageHeader
        title="Help & user guide"
        description="Step-by-step walkthroughs, role-based flows, and visual diagrams. Press / to search."
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the guide…  (press /)"
              className="pl-9 pr-8"
              aria-label="Search the user guide"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        }
      />

      {/* Mobile-only TOC trigger */}
      <button
        type="button"
        onClick={() => setTocOpen(true)}
        className="lg:hidden inline-flex items-center gap-1.5 mb-4 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
      >
        <Menu className="h-4 w-4" />
        Contents ({toc.length})
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-[14rem,1fr] gap-8">
        {/* Desktop TOC */}
        <aside className="hidden lg:block">
          <div className="sticky top-20">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              <ListTree className="h-3.5 w-3.5" />
              Contents
            </p>
            <TocList toc={toc} active={active} onClick={onTocClick} />
            <div className="mt-6 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
              <BookOpen className="h-4 w-4 mb-1" />
              Tip: press <kbd className="rounded bg-white px-1 border border-blue-200">/</kbd> to search · diagrams render as you scroll.
            </div>
          </div>
        </aside>

        <article className="help-doc min-w-0">
          <MarkdownBody source={filtered} />
        </article>
      </div>

      {/* Mobile TOC drawer */}
      {tocOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 lg:hidden"
          onClick={() => setTocOpen(false)}
        >
          <aside
            className="absolute right-0 top-0 bottom-0 w-[85%] max-w-xs bg-white shadow-xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <ListTree className="h-4 w-4" />
                Contents
              </p>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close contents"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <TocList toc={toc} active={active} onClick={onTocClick} />
            </div>
          </aside>
        </div>
      )}

      {/* Back to top */}
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 z-30 rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-700 h-11 w-11 grid place-items-center transition-opacity"
          aria-label="Back to top"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------
// TocList — shared between desktop sidebar and mobile drawer
// ---------------------------------------------------------------------
function TocList({
  toc,
  active,
  onClick,
}: {
  toc: TocEntry[]
  active: string | null
  onClick: (id: string) => void
}) {
  return (
    <nav className="space-y-1 text-sm border-l border-slate-200">
      {toc.map((entry) => (
        <a
          key={entry.id}
          href={`#${entry.id}`}
          onClick={(e) => {
            e.preventDefault()
            onClick(entry.id)
          }}
          className={cn(
            'block border-l-2 -ml-px pl-3 py-0.5 transition-colors',
            active === entry.id
              ? 'border-brand-600 text-brand-700 font-medium'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-400',
            entry.level === 3 && 'pl-6 text-xs',
          )}
        >
          {entry.title}
        </a>
      ))}
    </nav>
  )
}
