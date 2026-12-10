import { describe, expect, it } from 'vitest'
import { formatCompactCurrency } from './format'

describe('formatCompactCurrency', () => {
  it('formats crore values without K prefix', () => {
    expect(formatCompactCurrency(4.604e9)).toBe('₹460.4Cr')
    expect(formatCompactCurrency(1.73e10)).toBe('₹1,730Cr')
    expect(formatCompactCurrency(2.16e11)).toBe('₹21,600Cr')
  })

  it('formats lakh values', () => {
    expect(formatCompactCurrency(5_00_000)).toBe('₹5L')
    expect(formatCompactCurrency(12_50_000)).toBe('₹12.5L')
  })

  it('never produces KCr or LCr for any value', () => {
    expect(formatCompactCurrency(1e10)).not.toContain('KCr')
    expect(formatCompactCurrency(1e11)).not.toContain('KCr')
    expect(formatCompactCurrency(1e12)).not.toContain('LCr')
  })

  it('All stages amount equals sum of stage amounts (raw values)', () => {
    // The raw value passed to the formatter must be the sum; the formatter
    // must not scale it differently than individual stage values.
    const stages = [4.604e9, 4.014e9, 3.338e9, 2.728e9, 2.646e9, 0, 0]
    const total = stages.reduce((a, b) => a + b, 0)
    // Both must be in Cr and consistent; total must not introduce a K prefix
    expect(formatCompactCurrency(total)).not.toContain('KCr')
    expect(formatCompactCurrency(total)).toContain('Cr')
  })
})
