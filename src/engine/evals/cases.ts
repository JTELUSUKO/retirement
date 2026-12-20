import type { StressTest } from '../scenarios'
import { basePlan } from '../testFixtures'
import type { Account, Plan } from '../types'

/**
 * Engine evals: fixed plans whose results are checked against saved numbers (golden.json) and against rules that
 * must always hold (a bigger balance never lowers the chance the money lasts). Each case says in words what it is for,
 * so a changed number can be traced to the part of the engine that caused it.
 */
export interface EvalCase {
  id: string
  /** What this plan is, in plain words */
  about: string
  plan: Plan
  stress?: StressTest
}

/** Typical long-run assumptions: 5% after retiring, 7% while working, 2.5% inflation, a 0.1% fee. */
const market: Plan['assumptions'] = {
  returnPreRetirement: 0.07,
  returnPostRetirement: 0.05,
  volatilityPreRetirement: 0.15,
  volatilityPostRetirement: 0.1,
  inflation: 0.025,
  annualFee: 0.001,
}

const account = (type: Account['type'], balance: number, extra: Partial<Account> = {}): Account => ({
  id: `${type}-${balance}`,
  name: type,
  type,
  balance,
  annualContribution: 0,
  employerMatch: 0,
  costBasis: null,
  ...extra,
})

/** A single person already retired at 65 with one pre-tax account, $2,400 a month from Social Security, living to 95. */
const retiree: Plan = {
  ...basePlan,
  state: 'TX',
  currentAge: 65,
  retirementAge: 65,
  lifeExpectancy: 95,
  accounts: [account('401k', 1_000_000)],
  annualSpending: 50_000,
  socialSecurityAtFRA: 2_400,
  socialSecurityClaimAge: 67,
  assumptions: market,
}

/** A couple, both 65 and retired, one pre-tax and one Roth account, both claiming Social Security at 67. */
const couple: Plan = {
  ...retiree,
  filingStatus: 'married',
  spouseCurrentAge: 65,
  spouseSocialSecurityAtFRA: 1_500,
  accounts: [account('401k', 700_000), account('roth', 300_000)],
  annualSpending: 75_000,
}

/** A 40-year-old saving for retirement at 65 */
const saver: Plan = {
  ...basePlan,
  state: 'TX',
  currentAge: 40,
  retirementAge: 65,
  lifeExpectancy: 95,
  accounts: [account('401k', 150_000, { annualContribution: 20_000, employerMatch: 5_000 })],
  annualPay: 120_000,
  annualSpending: 60_000,
  socialSecurityAtFRA: 2_800,
  socialSecurityClaimAge: 67,
  assumptions: market,
}

export const EVAL_CASES: EvalCase[] = [
  // The same retiree with a little, a fair amount and a lot of savings: the verdict bands (70% and 85%)
  { id: 'retiree-thin', about: 'Retired at 65 with $400k and $50k a year of spending: should run out', plan: { ...retiree, accounts: [account('401k', 400_000)] } },
  { id: 'retiree-middle', about: 'Retired at 65 with $750k: close to the line', plan: { ...retiree, accounts: [account('401k', 750_000)] } },
  { id: 'retiree-base', about: 'Retired at 65 with $1M: the reference plan', plan: retiree },
  { id: 'retiree-comfortable', about: 'Retired at 65 with $2.5M: should last in nearly every run', plan: { ...retiree, accounts: [account('401k', 2_500_000)] } },
  { id: 'retiree-no-social-security', about: 'The reference plan with no Social Security at all', plan: { ...retiree, socialSecurityAtFRA: 0 } },

  // Social Security timing
  { id: 'claim-at-62', about: 'The reference plan, claiming Social Security at 62', plan: { ...retiree, socialSecurityClaimAge: 62 } },
  { id: 'claim-at-70', about: 'The reference plan, claiming Social Security at 70', plan: { ...retiree, socialSecurityClaimAge: 70 } },

  // Who and where
  { id: 'couple', about: 'A married couple, both 65, with a pre-tax and a Roth account', plan: couple },
  {
    id: 'couple-survivor',
    about: 'The couple when you die at 80: the spouse keeps the larger benefit and spends 75% as much',
    plan: { ...couple, survivor: { enabled: true, whoDies: 'you', firstDeathAge: 80, spendingShare: 0.75 } },
  },
  { id: 'high-tax-state', about: 'The reference plan in California, which taxes retirement income', plan: { ...retiree, state: 'CA' } },
  {
    id: 'mixed-accounts',
    about: 'The reference plan split across pre-tax, Roth, taxable (with gains) and cash accounts',
    plan: {
      ...retiree,
      accounts: [account('401k', 400_000), account('roth', 200_000), account('taxable', 300_000, { costBasis: 150_000 }), account('cash', 100_000)],
    },
  },

  // Other money in and out
  {
    id: 'pension',
    about: 'The reference plan plus a $20k a year pension that does not keep up with inflation',
    plan: {
      ...retiree,
      incomeStreams: [{ id: 'p', name: 'Pension', kind: 'pension', annualAmount: 20_000, startAge: 65, endAge: null, inflationAdjusted: false, taxableShare: 1, survivorShare: 1 }],
    },
  },
  {
    id: 'healthcare-before-medicare',
    about: 'Retired at 60 with $1.2M, paying for health insurance until Medicare at 65',
    plan: {
      ...retiree,
      currentAge: 60,
      retirementAge: 60,
      accounts: [account('401k', 1_200_000)],
      healthcare: { preMedicareAnnual: 12_000, medicareAnnual: 5_000, excessInflation: 0.02 },
    },
  },
  {
    id: 'guardrails',
    about: 'The middle plan, cutting spending in bad markets instead of keeping it fixed',
    plan: { ...retiree, accounts: [account('401k', 750_000)], spendingRule: { type: 'guardrails', band: 0.2, adjustment: 0.1, floor: 0.75 } },
  },
  {
    id: 'long-term-care',
    about: 'The reference plan with three years of $100k-a-year care from age 85',
    plan: { ...retiree, longTermCare: { enabled: true, who: 'you', startAge: 85, years: 3, annualCost: 100_000 } },
  },
  {
    id: 'annuity',
    about: 'The reference plan with $300k of the pre-tax account put into an annuity at 65',
    plan: { ...retiree, annuityPurchase: { enabled: true, amount: 300_000, purchaseAge: 65, payoutRate: null, inflationAdjusted: false, fundedFrom: 'pretax' } },
  },
  {
    id: 'roth-conversion',
    about: 'A retiree at 60 with $1M pre-tax, converting to Roth up to the 12% bracket from 60 to 72',
    plan: {
      ...retiree,
      currentAge: 60,
      retirementAge: 60,
      rothConversion: { enabled: true, fillToRate: 0.12, fromAge: 60, toAge: 72, stayUnderIrmaa: true },
    },
  },

  // Saving up
  { id: 'saver-on-track', about: 'A 40-year-old saving $25k a year with $150k today', plan: saver },
  { id: 'saver-late-start', about: 'A 55-year-old with $150k saving $10k a year, retiring at 67', plan: { ...saver, currentAge: 55, retirementAge: 67, accounts: [account('401k', 150_000, { annualContribution: 10_000 })] } },
  {
    id: 'saver-college',
    about: 'The on-track saver with two years of $30k college costs starting at 55',
    plan: {
      ...saver,
      bigExpenses: [
        { id: 'c', name: 'College', kind: 'college', annualAmount: 30_000, years: 2, childAgeNow: null, atChildAge: 18, startAge: 55, excessInflation: 0.03, collegeType: null, saved529: 0, yearly529: 0 },
      ],
    },
  },

  // Stress tests, on the reference plan
  { id: 'stress-crash', about: 'The reference plan with a market crash just after retiring', plan: retiree, stress: 'crash' },
  { id: 'stress-high-inflation', about: 'The reference plan with years of high inflation', plan: retiree, stress: 'high-inflation' },
  { id: 'stress-long-term-care', about: 'The reference plan with the long-term-care stress test', plan: retiree, stress: 'long-term-care' },
]

/** Pairs where the second plan is better off in every way that matters, so it can never score lower. */
export const NEVER_WORSE: { better: string; worse: string; why: string }[] = [
  { better: 'retiree-comfortable', worse: 'retiree-base', why: 'more savings' },
  { better: 'retiree-base', worse: 'retiree-middle', why: 'more savings' },
  { better: 'retiree-middle', worse: 'retiree-thin', why: 'more savings' },
  { better: 'retiree-base', worse: 'retiree-no-social-security', why: 'Social Security income' },
  { better: 'retiree-base', worse: 'long-term-care', why: 'no long-term-care bill' },
  { better: 'retiree-base', worse: 'stress-crash', why: 'no crash' },
  { better: 'retiree-base', worse: 'stress-high-inflation', why: 'no extra inflation' },
  { better: 'retiree-base', worse: 'stress-long-term-care', why: 'no long-term-care bill' },
  { better: 'pension', worse: 'retiree-base', why: 'a pension on top' },
  { better: 'retiree-base', worse: 'high-tax-state', why: 'no state income tax' },
]
