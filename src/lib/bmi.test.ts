import { describe, expect, it } from 'vitest'
import {
  ageInMonths,
  classifyNutritionalStatus,
  computeBmi,
  nutritionalStatusLabel,
} from './bmi'

describe('computeBmi', () => {
  it('matches the standard formula to two decimals', () => {
    expect(computeBmi(120, 18)).toBe(12.5)
    expect(computeBmi(150, 45)).toBe(20)
    expect(computeBmi(110, 22)).toBe(18.18)
  })

  it('returns null for non-positive height', () => {
    expect(computeBmi(0, 20)).toBeNull()
    expect(computeBmi(-1, 20)).toBeNull()
  })
})

describe('ageInMonths', () => {
  it('counts whole months between dates', () => {
    expect(ageInMonths('2014-03-15', new Date('2026-05-09'))).toBe(145)
  })

  it('subtracts a month when day-of-month not yet reached', () => {
    expect(ageInMonths('2014-03-15', new Date('2026-03-14'))).toBe(143)
    expect(ageInMonths('2014-03-15', new Date('2026-03-15'))).toBe(144)
  })

  it('returns 0 for future birthdates', () => {
    expect(ageInMonths('2099-01-01', new Date('2026-01-01'))).toBe(0)
  })
})

describe('classifyNutritionalStatus', () => {
  it('matches DepEd-style buckets at 10y (120 months)', () => {
    expect(classifyNutritionalStatus(120, 'male', 12.0)).toBe('severely_wasted')
    expect(classifyNutritionalStatus(120, 'male', 13.0)).toBe('wasted')
    expect(classifyNutritionalStatus(120, 'male', 16.0)).toBe('normal')
    expect(classifyNutritionalStatus(120, 'male', 19.0)).toBe('overweight')
    expect(classifyNutritionalStatus(120, 'male', 22.0)).toBe('obese')
  })

  it('shifts cutoffs upward for adolescents (≥144 months)', () => {
    // Female 12.5y baselines: sev 13.8, was 14.7, ovw 21.2, obe 25.0
    expect(classifyNutritionalStatus(150, 'female', 13.0)).toBe('severely_wasted')
    expect(classifyNutritionalStatus(150, 'female', 14.0)).toBe('wasted')
    expect(classifyNutritionalStatus(150, 'female', 18.0)).toBe('normal')
    expect(classifyNutritionalStatus(150, 'female', 22.0)).toBe('overweight')
    expect(classifyNutritionalStatus(150, 'female', 25.5)).toBe('obese')
  })

  it('treats null BMI as normal (defensive default)', () => {
    expect(classifyNutritionalStatus(120, 'male', null)).toBe('normal')
  })

  it('exposes a label for every status', () => {
    expect(nutritionalStatusLabel.severely_wasted).toBe('Severely Wasted')
    expect(nutritionalStatusLabel.normal).toBe('Normal')
    expect(nutritionalStatusLabel.obese).toBe('Obese')
  })
})
