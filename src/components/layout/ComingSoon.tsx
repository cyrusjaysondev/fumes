import { PageHeader } from './PageHeader'

interface ComingSoonProps {
  title: string
  phase: string
}

export function ComingSoon({ title, phase }: ComingSoonProps) {
  return (
    <div className="p-8">
      <PageHeader title={title} description={`${phase} — coming soon.`} />
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <p className="text-sm text-slate-500">
          This module is scheduled for <span className="font-medium">{phase}</span>.
          See <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">PHASES.md</code> for scope and acceptance criteria.
        </p>
      </div>
    </div>
  )
}
