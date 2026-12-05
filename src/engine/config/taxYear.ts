// US limits and rules for one tax year. This is the file to update each year (see YEARLY_UPDATE.md): the planner,
// the calculators and the year, dates, tax tables and source links on the calculator pages all read from it.
// Verified 2026-12-05 against:
//   IR-2026-136 (401k/IRA limits), Rev. Proc. 2026-24 (HSA), Rev. Proc. 2026-35 (brackets, standard and
//   65+ deductions), Schedule 1-A Part V (senior deduction), Pub. 590-B Table III (RMD divisors),
//   IRS Social Security taxation thresholds, SSA early/late claiming rules.

import { STATE_RULES_YEAR } from './stateRules.ts'

export const TAX_CONFIG = {
  year: 2027,
  /** When these figures were last checked against the sources (ISO date; shown on the pages as "last reviewed"). */
  reviewed: '2026-12-05',
  /**
   * Official sources for this year's figures, linked from the planner footer and the calculator pages.
   * Several URLs name the year (e.g. Rev. Proc. 2026-35, the CMS 2027 fact sheet): replace them each year.
   */
  sources: {
    revProc: { url: 'https://www.irs.gov/pub/irs-drop/rp-26-35.pdf', name: 'IRS Revenue Procedure 2026-35 (PDF)', short: 'IRS Rev. Proc. 2026-35' },
    seniorDeduction: {
      url: 'https://www.irs.gov/newsroom/one-big-beautiful-bill-act-tax-deductions-for-working-americans-and-seniors',
      name: 'IRS: Tax deductions for working Americans and seniors',
    },
    planLimits: {
      url: 'https://www.irs.gov/newsroom/401k-limit-increases-to-25500-for-2027-ira-limit-remains-7500',
      name: 'IRS: 2027 retirement plan limits',
    },
    rmdFaq: { url: 'https://www.irs.gov/retirement-plans/retirement-plan-and-ira-required-minimum-distributions-faqs', name: 'IRS: Required minimum distributions FAQs' },
    rmdTopics: {
      url: 'https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-required-minimum-distributions-rmds',
      name: 'IRS: Retirement topics, required minimum distributions',
    },
    pub590a: { url: 'https://www.irs.gov/publications/p590a', name: 'IRS Publication 590-A' },
    pub590b: { url: 'https://www.irs.gov/publications/p590b', name: 'IRS Publication 590-B' },
    pub915: { url: 'https://www.irs.gov/publications/p915', name: 'IRS Publication 915' },
    rothIras: { url: 'https://www.irs.gov/retirement-plans/roth-iras', name: 'IRS: Roth IRAs' },
    earlyDistributions: {
      url: 'https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-exceptions-to-tax-on-early-distributions',
      name: 'IRS: Exceptions to tax on early distributions',
    },
    estimatedTaxes: { url: 'https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes', name: 'IRS: Estimated taxes' },
    medicarePremiums: {
      url: 'https://www.cms.gov/newsroom/fact-sheets/2027-medicare-parts-b-premiums-deductibles',
      name: 'CMS: 2027 Medicare Parts A & B premiums and deductibles',
    },
    ssaMedicare: { url: 'https://www.ssa.gov/benefits/medicare/medicare-premiums.html', name: 'Social Security Administration: Medicare premiums' },
    ssaEarly: { url: 'https://www.ssa.gov/benefits/retirement/planner/agereduction.html', name: 'SSA: Retirement age and benefit reduction' },
    ssaEarningsTest: { url: 'https://www.ssa.gov/oact/cola/rtea.html', name: 'SSA: Exempt amounts under the earnings test' },
    ssaDelayed: { url: 'https://www.ssa.gov/benefits/retirement/planner/delayret.html', name: 'SSA: Delayed retirement credits' },
    mySocialSecurity: { url: 'https://www.ssa.gov/myaccount/', name: 'my Social Security' },
    lifeExpectancy: { url: 'https://www.ssa.gov/oact/population/longevity.html', name: 'SSA: Life expectancy calculator' },
    ssaPlanning: {
      url: 'https://www.ssa.gov/benefits/retirement/planner/otherthings.html',
      name: 'SSA: Important things to consider when planning for retirement',
    },
    cpi: { url: 'https://www.bls.gov/cpi/', name: 'U.S. Bureau of Labor Statistics: Consumer Price Index' },
    collegePricing: { url: 'https://research.collegeboard.org/trends/college-pricing/highlights', name: 'College Board: Trends in College Pricing' },
    weddingCost: { url: 'https://www.theknot.com/content/average-wedding-cost', name: 'The Knot: Average wedding cost' },
    kidsAccountFaq: { url: 'https://www.irs.gov/faqs/trump-accounts-frequently-asked-questions', name: 'IRS: Children’s account frequently asked questions' },
    kidsAccountNotice: { url: 'https://www.irs.gov/pub/irs-drop/n-25-68.pdf', name: 'IRS Notice 2025-68 (PDF)' },
    kidsAccountForm: { url: 'https://www.irs.gov/pub/irs-pdf/i4547.pdf', name: 'IRS: Instructions for Form 4547 (PDF)' },
    acaIncome: { url: 'https://www.healthcare.gov/income-and-household-information/income/', name: 'HealthCare.gov: What income to include' },
    // Follows the state rules' own year (stateRules.ts), which is regenerated when the Tax Foundation table is out
    stateTax: {
      url: `https://taxfoundation.org/data/all/state/state-income-tax-rates-${STATE_RULES_YEAR}/`,
      name: `Tax Foundation: ${STATE_RULES_YEAR} state income tax rates and brackets`,
    },
  },
  contributionLimits: {
    k401: 25_500,
    k401CatchUp50: 8_500,
    /** "Super catch-up" for ages 60–63 (replaces the regular catch-up). */
    k401CatchUp60to63: 11_750,
    ira: 7_500,
    iraCatchUp50: 1_100,
    hsaSelf: 4_500,
    hsaFamily: 9_000,
    hsaCatchUp55: 1_000,
  },
  /**
   * Presets for big expenses (planner): average yearly college costs, College Board "Trends in College Pricing"
   * (published tuition and fees plus on-campus housing and food, 2026–27), and The Knot's average wedding cost.
   */
  bigExpenses: {
    college: {
      publicInState: 26_720,
      publicOutOfState: 47_160,
      privateNonprofit: 62_920,
      /** Default yearly growth above inflation */
      excessInflation: 0.01,
      years: 4,
      startChildAge: 18,
      /** Lifetime limit on moving leftover 529 money to the beneficiary's Roth IRA (SECURE 2.0) */
      rothRolloverLimit: 35_000,
    },
    wedding: { amount: 34_000, childAge: 30 },
  },
  /**
   * Children's investment accounts created by the 2025 tax law (Notice 2025-68, Form 4547 instructions, IRS FAQ):
   * IRA-type accounts for children under 18, invested only in low-cost broad US stock index funds until January 1 of
   * the year the child turns 18, then treated like a traditional IRA.
   */
  kidsAccount: {
    /** Yearly cap on contributions from family, friends and employers (indexed in $100 steps after 2027) */
    annualLimit: 5_000,
    /** Employer contributions per employee per year; they count toward the annual cap */
    employerLimit: 2_500,
    /** Both limits stay at these dollar amounts through this year, then rise with inflation */
    limitsFixedThrough: 2027,
    /** One-time federal deposit for eligible US-citizen children born in these years; outside the cap */
    pilotAmount: 1_000,
    pilotBirthYears: [2025, 2028] as [number, number],
    /** Most an eligible fund may charge each year */
    expenseCap: 0.001,
    /** Withdrawals open on January 1 of the year the child turns this age */
    accessAge: 18,
  },
  socialSecurity: {
    fullRetirementAge: 67,
    earliestClaimAge: 62,
    latestClaimAge: 70,
    /**
     * Earnings test for benefits paid while working before full retirement age: yearly pay above the limit withholds
     * $1 of benefits for every $2 (the higher limit in the year you reach full retirement age isn't modeled).
     */
    earningsLimit: 25_560,
    earningsWithholdingRate: 0.5,
  },
  rmd: {
    /** RMD start age for people born 1951–1959; 75 for born 1960 or later (SECURE 2.0). */
    startAgeBorn1951to1959: 73,
    startAgeBorn1960Plus: 75,
    /**
     * IRS Uniform Lifetime Table (Pub. 590-B, effective 2022): divisor by age.
     * RMD = prior year-end pre-tax balance / divisor.
     */
    uniformLifetimeTable: {
      72: 27.4, 73: 26.5, 74: 25.5, 75: 24.6, 76: 23.7, 77: 22.9, 78: 22.0, 79: 21.1,
      80: 20.2, 81: 19.4, 82: 18.5, 83: 17.7, 84: 16.8, 85: 16.0, 86: 15.2, 87: 14.4,
      88: 13.7, 89: 12.9, 90: 12.2, 91: 11.5, 92: 10.8, 93: 10.1, 94: 9.5, 95: 8.9,
      96: 8.4, 97: 7.8, 98: 7.3, 99: 6.8, 100: 6.4, 101: 6.0, 102: 5.6, 103: 5.2,
      104: 4.9, 105: 4.6, 106: 4.3, 107: 4.1, 108: 3.9, 109: 3.7, 110: 3.5,
    } as Record<number, number>,
  },
  medicare: {
    /** HSA contributions also stop here (no contributions once on Medicare). */
    eligibilityAge: 65,
  },
  /**
   * Medicare income-related monthly adjustment amounts (IRMAA), CMS 2027 fact sheet: per person per month, by
   * MAGI from two years earlier. [single upper bound, joint upper bound, Part B extra, Part D extra].
   * The last tier has no upper bound.
   */
  irmaa: [
    [112_000, 224_000, 0, 0],
    [141_000, 282_000, 83.7, 15.4],
    [177_000, 354_000, 209.4, 39.7],
    [212_000, 424_000, 335.0, 64.0],
    [500_000, 750_000, 460.6, 88.3],
    [Infinity, Infinity, 502.4, 96.4],
  ] as [number, number, number, number][],
  federalTax: {
    /** Ordinary income brackets: [upper bound of bracket, rate]. Indexed to inflation each year. */
    brackets: {
      single: [[12_800, 0.1], [52_025, 0.12], [109_125, 0.22], [208_325, 0.24], [264_550, 0.32], [661_375, 0.35], [Infinity, 0.37]],
      married: [[25_600, 0.1], [104_050, 0.12], [218_250, 0.22], [416_650, 0.24], [529_100, 0.32], [793_650, 0.35], [Infinity, 0.37]],
    } as Record<'single' | 'married', [number, number][]>,
    standardDeduction: { single: 16_600, married: 33_200 },
    /** Extra standard deduction per person aged 65+. Indexed. */
    additionalDeduction65: { single: 2_100, married: 1_700 },
    /**
     * Temporary senior deduction (OBBBA): $6,000 per person 65+, tax years 2025–2028; each person's
     * $6,000 is reduced by 6% of MAGI above the threshold (Schedule 1-A Part V). Not indexed.
     */
    seniorDeduction: { amount: 6_000, firstYear: 2025, lastYear: 2028, phaseOutStart: { single: 75_000, married: 150_000 }, phaseOutRate: 0.06 },
    /**
     * Long-term capital gains and qualified dividends (Rev. Proc. 2026-35 §3.03): 0% up to the first amount of
     * taxable income, 15% up to the second, 20% above. Indexed.
     */
    capitalGains: { zeroRateTop: { single: 51_050, married: 102_100 }, fifteenRateTop: { single: 563_200, married: 633_600 } },
    /** Net investment income tax: 3.8% above these modified AGIs (not indexed by law). */
    niit: { rate: 0.038, threshold: { single: 200_000, married: 250_000 } },
    /** 10% additional tax on retirement-plan withdrawals before 59½ (Rule of 55 for 401(k)s left at 55+). */
    earlyWithdrawal: { penalty: 0.1, ruleOf55Age: 55 },
    /** Social Security taxation thresholds on provisional income. Not indexed by law. */
    socialSecurityThresholds: { single: [25_000, 34_000], married: [32_000, 44_000] } as Record<'single' | 'married', [number, number]>,
  },
} as const

/** The review date as shown on the pages: "December 5, 2026" */
export const REVIEWED_DATE = new Date(`${TAX_CONFIG.reviewed}T00:00:00Z`).toLocaleDateString('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})
