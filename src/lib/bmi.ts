import type { NutritionalStatus, Sex } from '@/types'

export function computeBmi(heightCm: number, weightKg: number): number | null {
  if (!heightCm || heightCm <= 0) return null
  const m = heightCm / 100
  return Math.round((weightKg / (m * m)) * 100) / 100
}

export function ageInMonths(birthdate: string, on: Date = new Date()): number {
  const birth = new Date(birthdate)
  const years = on.getFullYear() - birth.getFullYear()
  const months = on.getMonth() - birth.getMonth()
  const days = on.getDate() - birth.getDate()
  return Math.max(0, years * 12 + months - (days < 0 ? 1 : 0))
}

/**
 * Mirror of public.classify_nutritional_status() in SQL.
 * Used for client-side previews; the server trigger is the source of truth.
 */
export function classifyNutritionalStatus(
  ageMonths: number,
  sex: Sex,
  bmi: number | null,
): NutritionalStatus {
  if (bmi == null) return 'normal'
  let sev = sex === 'male' ? 12.5 : 12.3
  let was = sex === 'male' ? 13.5 : 13.2
  let ovw = sex === 'male' ? 18.5 : 18.7
  let obe = sex === 'male' ? 21.0 : 21.5
  if (ageMonths >= 144) {
    sev += 1.5
    was += 1.5
    ovw += 2.5
    obe += 3.5
  }
  if (bmi < sev) return 'severely_wasted'
  if (bmi < was) return 'wasted'
  if (bmi < ovw) return 'normal'
  if (bmi < obe) return 'overweight'
  return 'obese'
}

export const nutritionalStatusLabel: Record<NutritionalStatus, string> = {
  severely_wasted: 'Severely Wasted',
  wasted: 'Wasted',
  normal: 'Normal',
  overweight: 'Overweight',
  obese: 'Obese',
}

export const nutritionalStatusTone: Record<
  NutritionalStatus,
  'red' | 'amber' | 'green' | 'blue' | 'slate'
> = {
  severely_wasted: 'red',
  wasted: 'amber',
  normal: 'green',
  overweight: 'amber',
  obese: 'red',
}
