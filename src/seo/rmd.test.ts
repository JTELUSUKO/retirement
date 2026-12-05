import { describe, expect, it } from 'vitest'
import { TAX_CONFIG } from '../engine/config/taxYear'
import { rmdCalculator, type RmdInputs } from './rmd'

// The calculator works in the tax year, so ages and dates follow it
const YEAR = TAX_CONFIG.year

const base: RmdInputs = {
  status: 'single',
  state: '',
  otherIncome: 20_000,
  socialSecurity: 30_000,
  birthYear: YEAR - 74,
  balance: 500_000,
  annualReturn: 0.05,
}

describe('RMD calculator', () => {
  it('divides last year-end balance by the Uniform Lifetime Table divisor', () => {
    const r = rmdCalculator(base)
    expect(r.age).toBe(74)
    expect(r.divisor).toBe(25.5)
    expect(r.rmd).toBeCloseTo(500_000 / 25.5, 2)
    expect(r.deadline).toBe(`December 31, ${YEAR}`)
    expect(r.firstYearGrace).toBe(false)
  })

  it('start age 73 for 1951–1959, 75 for 1960 or later', () => {
    // Born 1951–1959 or 1960 or later, whatever the tax year (checked so the ages stay meaningful)
    expect(YEAR - 73).toBeGreaterThanOrEqual(1951)
    expect(YEAR - 73).toBeLessThanOrEqual(1959)
    expect(rmdCalculator({ ...base, birthYear: YEAR - 73 })).toMatchObject({ age: 73, startAge: 73, firstYear: YEAR, firstYearGrace: true, deadline: `April 1, ${YEAR + 1}` })
    const young = rmdCalculator({ ...base, birthYear: YEAR - 64 })
    expect(young).toMatchObject({ age: 64, startAge: 75, firstYear: YEAR + 11, rmd: 0, divisor: null, tax: null })
  })

  it('projects future RMDs, withdrawing each one before growth', () => {
    const r = rmdCalculator(base)
    expect(r.schedule[0]).toMatchObject({ year: YEAR, age: 74, startBalance: 500_000, divisor: 25.5 })
    const next = (500_000 - 500_000 / 25.5) * 1.05
    expect(r.schedule[1].startBalance).toBeCloseTo(next, 2)
    expect(r.schedule[1].rmd).toBeCloseTo(next / 24.6, 2)
    expect(r.schedule).toHaveLength(25)
  })

  it('projects to the first RMD year when it is still ahead', () => {
    const r = rmdCalculator({ ...base, birthYear: YEAR - 64 })
    expect(r.schedule[0].year).toBe(YEAR + 11)
    expect(r.schedule[0].startBalance).toBeCloseTo(500_000 * 1.05 ** 11, 0)
  })

  it('stops at the end of the table', () => {
    const r = rmdCalculator({ ...base, birthYear: YEAR - 106 })
    expect(r.schedule.at(-1)!.age).toBe(110)
  })

  it('estimates the tax on the RMD', () => {
    const r = rmdCalculator(base)
    expect(r.tax!.extraTax).toBeGreaterThan(0)
    expect(r.tax!.irmaa.applies).toBe(true)
  })
})
