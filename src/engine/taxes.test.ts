import { describe, expect, it } from 'vitest'
import { TAX_CONFIG } from './config/taxYear'
import { projectPlan } from './projection'
import { federalIncomeTax, taxableSocialSecurity } from './taxes'
import { basePlan } from './testFixtures'
import type { Plan } from './types'

const tax = (ordinaryIncome: number, extra: Partial<Parameters<typeof federalIncomeTax>[0]> = {}) =>
  federalIncomeTax({ ordinaryIncome, socialSecurity: 0, age: 60, year: 2027, status: 'single', priceLevel: 1, ...extra })

describe('federalIncomeTax (2027)', () => {
  it('applies the standard deduction and brackets (single)', () => {
    // 50,000 − 16,600 = 33,400 taxable → 10% of 12,800 + 12% of 20,600
    expect(tax(50_000).taxableIncome).toBe(33_400)
    expect(tax(50_000).tax).toBeCloseTo(3_752)
  })

  it('uses married-filing-jointly brackets', () => {
    // 100,000 − 33,200 = 66,800 → 10% of 25,600 + 12% of 41,200
    expect(tax(100_000, { status: 'married' }).tax).toBeCloseTo(7_504)
  })

  it('adds the 65+ and temporary senior deductions through 2028', () => {
    // 40,000 − (16,600 + 2,100 + 6,000) = 15,300 → 10% of 12,800 + 12% of 2,500
    expect(tax(40_000, { age: 66 }).tax).toBeCloseTo(1_580)
    // 2029: senior deduction expired → 40,000 − 18,700 = 21,300 → 1,280 + 12% of 8,500
    expect(tax(40_000, { age: 66, year: 2029 }).tax).toBeCloseTo(2_300)
  })

  it('phases out the senior deduction at higher incomes', () => {
    // 175,000 income: reduction 6% × 100,000 = 6,000 → senior deduction gone
    expect(tax(175_000, { age: 66 }).taxableIncome).toBeCloseTo(175_000 - 16_600 - 2_100)
  })

  it('reduces each spouse’s senior deduction separately (Schedule 1-A Part V)', () => {
    // $200,000: excess $50,000 × 6% = $3,000 off each $6,000 → $3,000 × 2 = $6,000
    const r = tax(200_000, { age: 66, status: 'married' })
    expect(r.taxableIncome).toBeCloseTo(200_000 - 33_200 - 1_700 * 2 - 6_000)
  })

  it('indexes brackets and deductions with inflation', () => {
    expect(tax(100_000, { priceLevel: 2 }).tax).toBeCloseTo(tax(50_000).tax * 2)
  })

  it('owes nothing below the standard deduction', () => {
    expect(tax(16_000).tax).toBe(0)
  })
})

describe('taxableSocialSecurity', () => {
  it('is zero at low provisional income', () => {
    expect(taxableSocialSecurity(10_000, 20_000, 'single')).toBe(0)
  })

  it('taxes up to 50% between the two thresholds', () => {
    // provisional 30,000 → (30,000 − 25,000) / 2
    expect(taxableSocialSecurity(20_000, 20_000, 'single')).toBeCloseTo(2_500)
  })

  it('caps at 85% of benefits', () => {
    expect(taxableSocialSecurity(60_000, 30_000, 'single')).toBeCloseTo(25_500)
  })
})

describe('taxes in the projection', () => {
  const retiree = (accounts: Plan['accounts']): Plan => ({ ...basePlan, accounts, annualSpending: 60_000 })

  it('withdraws extra from pre-tax accounts to cover the tax', () => {
    // W = 60,000 + 1,280 + 12% × (W − 16,600 − 12,800) → 0.88 W = 57,752 → W ≈ 65,627.27 (stays in the 12% bracket)
    const y = projectPlan(retiree([{ ...basePlan.accounts[0], balance: 1_000_000 }]), TAX_CONFIG.year).years[0]
    expect(y.withdrawal).toBeCloseTo(65_627.27, 0)
    expect(y.tax).toBeCloseTo(5_627.27, 0)
  })

  it('charges no tax on Roth withdrawals', () => {
    const y = projectPlan(retiree([{ ...basePlan.accounts[0], type: 'roth', balance: 1_000_000 }]), TAX_CONFIG.year).years[0]
    expect(y.tax).toBe(0)
    expect(y.withdrawal).toBe(60_000)
  })

  it('stops HSA contributions at 65', () => {
    const plan: Plan = {
      ...basePlan,
      currentAge: 63,
      retirementAge: 67,
      lifeExpectancy: 68,
      accounts: [{ ...basePlan.accounts[0], type: 'hsa', balance: 0, annualContribution: 1_000 }],
    }
    const contributions = projectPlan(plan, TAX_CONFIG.year).years.slice(0, 4).map((y) => y.contributions)
    expect(contributions).toEqual([1_000, 1_000, 0, 0])
  })
})
