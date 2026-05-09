import * as XLSX from 'xlsx'

export function downloadXlsx(
  filename: string,
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>,
) {
  const wb = XLSX.utils.book_new()
  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.rows)
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31))
  }
  XLSX.writeFile(wb, filename)
}

export function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  const sheet = XLSX.utils.json_to_sheet(rows)
  const csv = XLSX.utils.sheet_to_csv(sheet)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function nutritionalStatusCounts<T extends { nutritional_status: string | null }>(
  rows: T[],
): Array<{ name: string; value: number }> {
  const counts: Record<string, number> = {
    severely_wasted: 0,
    wasted: 0,
    normal: 0,
    overweight: 0,
    obese: 0,
  }
  for (const r of rows) {
    const k = r.nutritional_status ?? ''
    if (k in counts) counts[k]++
  }
  const labels: Record<string, string> = {
    severely_wasted: 'Severely Wasted',
    wasted: 'Wasted',
    normal: 'Normal',
    overweight: 'Overweight',
    obese: 'Obese',
  }
  return Object.entries(counts).map(([k, v]) => ({ name: labels[k], value: v }))
}

export const NUTRITION_COLORS: Record<string, string> = {
  'Severely Wasted': '#dc2626',
  Wasted: '#f59e0b',
  Normal: '#10b981',
  Overweight: '#f59e0b',
  Obese: '#dc2626',
}
