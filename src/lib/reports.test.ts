import { describe, expect, it } from 'vitest'
import { nutritionalStatusCounts } from './reports'

describe('nutritionalStatusCounts', () => {
  it('buckets each status, returning fixed-order entries', () => {
    const counts = nutritionalStatusCounts([
      { nutritional_status: 'normal' },
      { nutritional_status: 'normal' },
      { nutritional_status: 'wasted' },
      { nutritional_status: 'severely_wasted' },
      { nutritional_status: 'obese' },
      { nutritional_status: null },
    ])
    expect(counts).toEqual([
      { name: 'Severely Wasted', value: 1 },
      { name: 'Wasted', value: 1 },
      { name: 'Normal', value: 2 },
      { name: 'Overweight', value: 0 },
      { name: 'Obese', value: 1 },
    ])
  })

  it('handles an empty input', () => {
    expect(nutritionalStatusCounts([])).toEqual([
      { name: 'Severely Wasted', value: 0 },
      { name: 'Wasted', value: 0 },
      { name: 'Normal', value: 0 },
      { name: 'Overweight', value: 0 },
      { name: 'Obese', value: 0 },
    ])
  })
})
