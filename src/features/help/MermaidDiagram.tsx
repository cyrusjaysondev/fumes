import { useEffect, useRef, useState } from 'react'
import type { MermaidConfig } from 'mermaid'

/**
 * Lazy mermaid diagram.
 *
 * Optimizations:
 *  - Mermaid is dynamically imported only on first viewport intersection,
 *    keeping the initial /help bundle small (mermaid + cytoscape weigh ~1MB).
 *  - Each diagram only renders when it scrolls within 200 px of the viewport.
 *  - The SVG is memoised in module-scope by chart text so re-mounts (e.g.
 *    after a search filter) are instant.
 */

let mermaidPromise: Promise<typeof import('mermaid')['default']> | null = null
const renderCache = new Map<string, string>()
let initialized = false

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((m) => m.default)
  }
  return mermaidPromise
}

const themeConfig: MermaidConfig = {
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'loose',
  fontFamily: 'inherit',
  // Let diagrams scale to their container so text isn't squeezed at small
  // viewports.
  flowchart: {
    htmlLabels: true,
    useMaxWidth: true,
    curve: 'basis',
    padding: 18,
    nodeSpacing: 55,
    rankSpacing: 70,
    diagramPadding: 12,
  },
  sequence: {
    useMaxWidth: true,
    diagramMarginX: 20,
    diagramMarginY: 12,
    boxMargin: 12,
    boxTextMargin: 6,
    noteMargin: 12,
    messageMargin: 40,
    actorMargin: 80,
    width: 170,
    height: 56,
    mirrorActors: false,
    wrap: true,
    wrapPadding: 12,
    messageFontSize: '13px',
    actorFontSize: '13px',
    noteFontSize: '12px',
  },
  state: {
    useMaxWidth: true,
    padding: 14,
    nodeSpacing: 55,
    rankSpacing: 60,
  },
  themeVariables: {
    fontSize: '14px',
    primaryColor: '#dbeafe',
    primaryTextColor: '#1e3a8a',
    primaryBorderColor: '#2563eb',
    lineColor: '#94a3b8',
    secondaryColor: '#dcfce7',
    tertiaryColor: '#fef3c7',
    background: '#ffffff',
  },
}

async function renderChart(chart: string): Promise<string> {
  const cached = renderCache.get(chart)
  if (cached) return cached

  const mermaid = await loadMermaid()
  if (!initialized) {
    mermaid.initialize(themeConfig)
    initialized = true
  }

  const id = `mermaid-${Math.random().toString(36).slice(2, 10)}`
  const { svg } = await mermaid.render(id, chart)
  renderCache.set(chart, svg)
  return svg
}

export function MermaidDiagram({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shouldRender, setShouldRender] = useState(() => renderCache.has(chart))
  const [svg, setSvg] = useState<string | null>(() => renderCache.get(chart) ?? null)
  const [error, setError] = useState<string | null>(null)

  // IntersectionObserver triggers the actual render once the diagram is near
  // the viewport.
  useEffect(() => {
    if (shouldRender) return
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setShouldRender(true)
      return
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldRender(true)
          obs.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [shouldRender])

  // Once we should render, kick off (or reuse) the async render.
  useEffect(() => {
    if (!shouldRender || svg) return
    let cancelled = false
    renderChart(chart)
      .then((out) => {
        if (!cancelled) setSvg(out)
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : 'Failed to render diagram')
      })
    return () => {
      cancelled = true
    }
  }, [shouldRender, svg, chart])

  if (error) {
    return (
      <pre className="my-6 rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700 whitespace-pre-wrap">
        {error}
        {'\n\n'}
        {chart}
      </pre>
    )
  }

  return (
    <div
      ref={ref}
      className="help-mermaid my-6 overflow-x-auto rounded-xl bg-slate-50 px-4 py-6 grid place-items-center min-h-[80px]"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    >
      {svg ? null : <DiagramSkeleton />}
    </div>
  )
}

function DiagramSkeleton() {
  return (
    <div className="flex items-center gap-2 text-xs text-slate-400">
      <span className="inline-block h-3 w-3 rounded-full bg-slate-300 animate-pulse" />
      Diagram loading…
    </div>
  )
}
