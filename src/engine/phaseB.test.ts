import { describe, expect, it } from 'vitest'
import { TAX_CONFIG } from './config/taxYear'
import { irmaaPerPersonYearly } from './irmaa'
import { projectPlan } from './projection'
import { bracketTop, federalIncomeTax } from './taxes'
import { basePlan } from './testFixtures'
import type { Account, Plan } from './types'

const account = (type: Account['type'], balance: number): Account => ({
  id: type, name: type, type, balance, annualContribution: 0, employerMatch: 0, costBasis: null,
})

describe('IRMAA (CMS 2027)', () => {
  it('charges nothing at or below $112k single / $224k joint', () => {
    expect(irmaaPerPersonYearly(112_000, 'single', 1)).toBe(0)
    expect(irmaaPerPersonYearly(224_000, 'married', 1)).toBe(0)
  })

  it('charges the tier’s Part B + Part D surcharges per person', () => {
    expect(irmaaPerPersonYearly(120_000, 'single', 1)).toBeCloseTo((83.7 + 15.4) * 12)
    expect(irmaaPerPersonYearly(300_000, 'married', 1)).toBeCloseTo((209.4 + 39.7) * 12)
    expect(irmaaPerPersonYearly(600_000, 'single', 1)).toBeCloseTo((502.4 + 96.4) * 12)
  })

  it('indexes the income thresholds', () => {
    expect(irmaaPerPersonYearly(200_000, 'single', 2)).toBe(0)
  })

  it('uses income from two years earlier, so the first two retired years have no surcharge', () => {
    // Single, retired at 66, big 401(k) and high spending → MAGI well above $112k
    const plan: Plan = { ...basePlan, currentAge: 66, retirementAge: 66, lifeExpectancy: 72, annualSpending: 200_000, accounts: [account('401k', 5_000_000)] }
    const years = projectPlan(plan, TAX_CONFIG.year).years
    expect(years[0].irmaa).toBe(0)
    expect(years[1].irmaa).toBe(0)
    expect(years[2].magi).toBeGreaterThan(112_000)
    expect(years[2].irmaa).toBeGreaterThan(0)
    expect(years[2].healthcare).toBeGreaterThanOrEqual(years[2].irmaa)
  })
})

describe('Roth conversions (fill the bracket)', () => {
  it('finds the top of each 2027 bracket', () => {
    expect(bracketTop(0.12, 'single', 1)).toBe(52_025)
    expect(bracketTop(0.22, 'married', 1)).toBe(218_250)
  })

  // Retired at 62, spending paid from cash, $1M in a traditional IRA, no other income
  const converter = (extra: Partial<Plan['rothConversion']> = {}, plan: Partial<Plan> = {}): Plan => ({
    ...basePlan,
    currentAge: 62, retirementAge: 62, lifeExpectancy: 80, annualSpending: 30_000,
    accounts: [account('cash', 600_000), account('traditional-ira', 1_000_000)],
    rothConversion: { enabled: true, fillToRate: 0.12, fromAge: 62, toAge: 64, stayUnderIrmaa: false, ...extra },
    ...plan,
  })

  it('converts exactly enough to fill the 12% bracket', () => {
    const y = projectPlan(converter(), TAX_CONFIG.year).years[0]
    // 16,600 standard deduction + 52,025 = 68,625 of conversion income
    expect(y.rothConversion).toBeCloseTo(68_625, -1)
    const check = federalIncomeTax({ ordinaryIncome: y.rothConversion, socialSecurity: 0, age: 62, year: 2027, status: 'single', priceLevel: 1 })
    expect(check.taxableOrdinary).toBeLessThanOrEqual(52_026)
  })

  it('moves the money into a Roth account (created if needed)', () => {
    const years = projectPlan(converter(), TAX_CONFIG.year).years
    expect(years[1].startByBucketReal.roth).toBeCloseTo(years[0].rothConversion, -1)
  })

  it('only converts inside the chosen ages', () => {
    const years = projectPlan(converter(), TAX_CONFIG.year).years
    expect(years.find((y) => y.age === 64)!.rothConversion).toBeGreaterThan(0)
    expect(years.find((y) => y.age === 65)!.rothConversion).toBe(0)
  })

  it('accounts for Social Security becoming taxable', () => {
    const y = projectPlan(converter({}, { socialSecurityAtFRA: 2_000, socialSecurityClaimAge: 62 }), TAX_CONFIG.year).years[0]
    const check = federalIncomeTax({ ordinaryIncome: y.rothConversion, socialSecurity: 2_000 * 0.7 * 12, age: 62, year: 2027, status: 'single', priceLevel: 1 })
    expect(check.taxableOrdinary).toBeGreaterThan(51_500)
    expect(check.taxableOrdinary).toBeLessThanOrEqual(52_026)
  })

  it('can stay under the first IRMAA threshold from age 63', () => {
    // Filling the 24% bracket would push MAGI far above $112k
    const years = projectPlan(converter({ fillToRate: 0.24, stayUnderIrmaa: true, fromAge: 62, toAge: 66 }), TAX_CONFIG.year).years
    expect(years.find((y) => y.age === 62)!.magi).toBeGreaterThan(112_000) // 62: doesn't affect Medicare yet
    expect(years.find((y) => y.age === 63)!.magi).toBeLessThanOrEqual(112_000)
    expect(years.find((y) => y.age === 65)!.irmaa).toBe(0)
  })

  it('shrinks later RMDs', () => {
    const at75 = (p: Plan) => projectPlan(p, TAX_CONFIG.year).years.find((y) => y.age === 75)!.rmd
    const without = converter({}, { rothConversion: { enabled: false, fillToRate: 0.12, fromAge: 0, toAge: 0, stayUnderIrmaa: false } })
    expect(at75(converter({ toAge: 72 }))).toBeLessThan(at75(without))
  })
})
