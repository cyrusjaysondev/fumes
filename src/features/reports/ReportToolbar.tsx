import { Printer, Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

interface Props {
  title: string
  subtitle?: string
  onExportXlsx: () => void
  printPath: string
  printDisabled?: boolean
  exportDisabled?: boolean
}

export function ReportToolbar({
  title,
  subtitle,
  onExportXlsx,
  printPath,
  printDisabled,
  exportDisabled,
}: Props) {
  return (
    <div className="flex items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && (
          <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          onClick={onExportXlsx}
          disabled={exportDisabled}
        >
          <Download className="h-4 w-4" />
          Excel
        </Button>
        <Link to={printPath} target="_blank" rel="noreferrer">
          <Button disabled={printDisabled}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
        </Link>
      </div>
    </div>
  )
}
