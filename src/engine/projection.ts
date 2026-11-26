import { BUCKET_OF, WITHDRAWAL_ORDER, emptyBuckets } from './accounts'
import { TAX_CONFIG } from './config/taxYear'
import { medianReturn } from './returns'
import { requiredMinimumDistribution, rmdStartAge } from './rmd'
import { benefitStartAges, householdAt, planEndAge, socialSecurityByPerson, spouseOffset } from './survivor'
import { annuityTaxableShare, payoutRate } from './annuity'
import { healthcarePerPerson } from './healthcare'
import { longTermCareAt } from './longTermCare'
import { expenseAt, expenseStartAge } from './bigExpenses'
import { incomeAtAge } from './income'
import { withAdjust, type MarketAdjust } from './scenarios'
import { stateIncomeTax } from './stateTax'
import { irmaaFirstThreshold, irmaaPerPersonYearly } from './irmaa'
import { MAX_TAXABLE_SOCIAL_SECURITY, bracketTop, federalIncomeTax, marginalRate, taxableSocialSecurity } from './taxes'
import type { FilingStatus, Plan, ProjectionResult, TaxBucket, YearResult } from './types'

/** Guardrail raises only restore earlier cuts: spending never goes above the plan. */
export const GUARDRAIL_CEILING = 1
/** Guardrails make no cuts in this many final years of the plan. */
export const GUARDRAIL_NO_CUT_YEARS = 15

/** Id of the hidden Roth account that receives conversions when the plan has none. */
export const CONVERTED_ROTH_ID = 'converted-roth'

/** Typical qualified-dividend yield of a stock-heavy brokerage account, taxed yearly in retirement. */
export const QUALIFIED_DIVIDEND_YIELD = 0.015

/** Penalty on non-medical HSA withdrawals before 65. */
export const HSA_PENALTY = 0.2

/**
 * Taxes on withdrawals during working years (big expenses before retirement): pre-tax and non-medical HSA
 * withdrawals and early Roth earnings are taxed at a typical working-years federal rate stacked on top of pay, and
 * capital gains at the usual 15%. State tax isn't added for them.
 */
export const WORKING_YEARS_ORDINARY_RATE = 0.22
export const WORKING_YEARS_GAINS_RATE = 0.15

/** Id of the hidden taxable account that holds reinvested RMDs when the plan has none. */
export const REINVESTED_RMD_ID = 'reinvested-rmd'

/** Market conditions for one year of the plan. */
export interface YearMarket {
  /** Nominal portfolio return, e.g. 0.07 */
  return: number
  /** Inflation over the year, e.g. 0.025 */
  inflation: number
}

/** Market conditions for year `t` (0 = current year). */
export type MarketFn = (t: number, retired: boolean) => YearMarket

/**
 * Year-by-year projection under the given market conditions, tracking each account.
 *
 * Timing rules (one row per year, age = your age at the start of that year):
 * - RMDs (from the RMD start age) are taken from pre-tax accounts at the start of
 *   the year, based on the start-of-year pre-tax balance.
 * - Retired years: spending not covered by income is withdrawn at the start of the
 *   year, using the RMD first, then accounts in WITHDRAWAL_ORDER (proportionally
 *   within each tax bucket). RMD money not needed for spending is reinvested in a
 *   taxable account.
 * - Federal income tax (retired years) is paid from savings too: pre-tax withdrawals
 *   (including the whole RMD), the taxable share of other income, taxable Social Security and non-medical HSA
 *   withdrawals are taxed (plus a 20% penalty on non-medical HSA money before 65).
 *   Cash withdrawals are untaxed. Roth contributions (and conversions) come out first and untaxed at any age; Roth
 *   earnings are untaxed from 59½, and before that are taxed as income plus the 10% penalty. Selling taxable (brokerage) investments realizes capital gains above
 *   cost basis, and brokerage accounts pay qualified dividends each year; both are taxed at capital-gains
 *   rates (plus NIIT), and as ordinary income by states. Pre-tax withdrawals before 59½ owe a 10% penalty
 *   (401(k)s are exempt under the Rule of 55 if you retire at 55+). Tax on pay during working years is not modeled.
 * - Social Security counts from each person's claiming age, working or not. While you're still working, pay above the
 *   earnings limit withholds benefits before full retirement age ($1 for every $2; all of them when pay isn't
 *   entered), and the months withheld raise the benefit from full retirement age, as if it had been claimed that
 *   much later. Benefits received while working are taxed on top of pay (less pre-tax and HSA contributions) and the
 *   rest is reinvested.
 * - State income tax (retired years) is added the same way, using the plan's state (see stateTax.ts).
 * - Healthcare costs (retired years) are added to spending, including Medicare surcharges (IRMAA) and any
 *   long-term care period; the HSA pays them first.
 * - Optional spending guardrails cut spending (excluding healthcare) after bad markets and restore it after good
 *   ones, measured from the year Social Security is flowing.
 * - Married couples can model one spouse dying first (see survivor.ts): from that age the survivor keeps
 *   the larger Social Security benefit, spends less, pays healthcare for one, and files single the next year.
 * - Big expenses (college, a wedding, …) are added to spending in the years they're paid, in any year, rising
 *   with inflation plus their own extra growth. A college expense uses its 529 first (tax-free; the 529 grows like
 *   your investments and gets its yearly contributions until the expense starts; anything left after is the
 *   child's and isn't counted). Before retirement the rest comes out of savings in the same order, taxed as
 *   described at WORKING_YEARS_ORDINARY_RATE (plus the 10% early-withdrawal penalty) and never cut by guardrails.
 * - Income beyond spending and tax is reinvested in a taxable account.
 * - An annuity purchase (at or after retirement) moves the premium out of savings at the
 *   start of the purchase year; payments start that year and last for life.
 * - Then every account grows for the year (cash earns inflation; others earn the
 *   market return), and working years add contributions at year end.
 * - "Savings at retirement" is the total balance at the start of the retirement-age year.
 *
 * Spending, contributions and Social Security are entered in today's dollars and rise
 * with realized inflation. Other income rises with inflation only if marked so; fixed
 * amounts (most annuities) stay flat. Other income counts in retired years only.
 */
export function simulatePath(
  plan: Plan,
  marketFor: MarketFn,
  startYear = new Date().getFullYear(),
): ProjectionResult {
  const accounts = [...plan.accounts]
  // RMD excess needs a taxable account to land in; add a hidden one if there isn't any.
  if (!accounts.some((a) => a.type === 'taxable')) {
    accounts.push({ id: REINVESTED_RMD_ID, name: 'Reinvested RMDs', type: 'taxable', balance: 0, annualContribution: 0, employerMatch: 0, costBasis: 0 })
  }
  if (plan.rothConversion.enabled && !accounts.some((a) => a.type === 'roth')) {
    accounts.push({ id: CONVERTED_ROTH_ID, name: 'Converted Roth', type: 'roth', balance: 0, annualContribution: 0, employerMatch: 0, costBasis: null })
  }
  const balances = accounts.map((a) => a.balance)
  // Cost basis of taxable (brokerage) accounts and contributions in Roth accounts; unused for other account types
  const basis = accounts.map((a) => (a.type === 'taxable' || a.type === 'roth' ? (a.costBasis ?? a.balance) : 0))
  const bucketOf = accounts.map((a) => BUCKET_OF[a.type])
  const indexesIn = (bucket: TaxBucket) => bucketOf.flatMap((b, i) => (b === bucket ? [i] : []))
  const pretax = indexesIn('pretax')
  const hsa = indexesIn('hsa')
  const roth = indexesIn('roth')
  const firstTaxable = bucketOf.indexOf('taxable')
  const total = () => balances.reduce((sum, b) => sum + b, 0)

  const isTaxable = bucketOf.map((b) => b === 'taxable')
  const fee = plan.assumptions.annualFee ?? 0
  const rothTarget = bucketOf.indexOf('roth')
  const { penalty: EARLY_PENALTY, ruleOf55Age } = TAX_CONFIG.federalTax.earlyWithdrawal
  // Rule of 55: 401(k)s can be withdrawn without the 10% penalty if you leave work at 55 or later
  const penaltyFreeEarly = pretax.filter((i) => accounts[i].type === '401k' && plan.retirementAge >= ruleOf55Age)
  const penalizedEarly = pretax.filter((i) => !penaltyFreeEarly.includes(i))

  /**
   * Take `amount` proportionally from the accounts `idx` in (bal, bas), tracking capital gains realized from
   * taxable accounts (the part of each sale above its share of cost basis).
   */
  const take = (bal: number[], bas: number[], idx: number[], amount: number) => {
    const available = idx.reduce((sum, i) => sum + bal[i], 0)
    if (available <= 0 || amount <= 0) return { taken: 0, gains: 0 }
    const taken = Math.min(amount, available)
    let gains = 0
    for (const i of idx) {
      const part = taken * (bal[i] / available)
      if (isTaxable[i] && bal[i] > 0) {
        const basisShare = Math.min(bas[i] / bal[i], 1)
        gains += part * (1 - basisShare)
        bas[i] -= part * basisShare
      }
      bal[i] -= part
    }
    return { taken, gains }
  }

  /** Take `amount` from the Roth accounts, contributions first; `earnings` is what had to come from growth. */
  const takeRoth = (bal: number[], bas: number[], amount: number) => {
    const contributed = roth.reduce((sum, i) => sum + bas[i], 0)
    const { taken } = take(bal, bas, roth, amount)
    const fromContributions = Math.min(taken, contributed)
    if (contributed > 0) for (const i of roth) bas[i] *= 1 - fromContributions / contributed
    return { taken, earnings: taken - fromContributions }
  }

  // Withdrawal order as account groups; before 59½, penalty-free pre-tax money comes before penalized money
  type Group = { bucket: TaxBucket; idx: number[]; penalized?: boolean }
  const normalGroups: Group[] = WITHDRAWAL_ORDER.map((bucket) => ({ bucket, idx: indexesIn(bucket) }))
  const earlyGroups: Group[] = WITHDRAWAL_ORDER.flatMap((bucket): Group[] =>
    bucket === 'pretax'
      ? [
          { bucket, idx: penaltyFreeEarly },
          { bucket, idx: penalizedEarly, penalized: true },
        ]
      : [{ bucket, idx: indexesIn(bucket) }],
  )
  // While still working the Rule of 55 doesn't apply yet: all pre-tax money before 59½ owes the penalty
  const workingGroups: Group[] = WITHDRAWAL_ORDER.map((bucket) => ({ bucket, idx: indexesIn(bucket), penalized: bucket === 'pretax' }))

  /**
   * Take the RMD, then `need` dollars from copies of the balances: the HSA pays up to `medicalCost` first
   * (tax-free), then accounts in withdrawal order. Before 59½, penalty-free money is used before pre-tax money
   * that would owe the 10% penalty. Pure: lets the tax loop try different amounts before committing.
   */
  const drawDown = (
    from: number[],
    fromBasis: number[],
    need: number,
    rmdRequired: number,
    medicalCost: number,
    age: number,
    convert = 0,
    working = false,
  ) => {
    const next = [...from]
    const nextBasis = [...fromBasis]
    const withdrawalsByBucket = emptyBuckets()
    const rmd = take(next, nextBasis, pretax, rmdRequired).taken
    withdrawalsByBucket.pretax += Math.min(rmd, need)
    const rmdReinvested = Math.max(rmd - need, 0)
    next[firstTaxable] += rmdReinvested
    nextBasis[firstTaxable] += rmdReinvested
    let remaining = Math.max(need - rmd, 0)
    let realizedGains = 0
    let penalized = 0
    let rothEarnings = 0

    const hsaMedical = take(next, nextBasis, hsa, Math.min(medicalCost, remaining)).taken
    withdrawalsByBucket.hsa += hsaMedical
    remaining -= hsaMedical

    // 59 is treated as after 59½ (withdrawals assumed in the second half of that year)
    for (const g of age >= 59 ? normalGroups : working ? workingGroups : earlyGroups) {
      if (remaining <= 0) break
      if (g.bucket === 'roth') {
        const { taken, earnings } = takeRoth(next, nextBasis, remaining)
        withdrawalsByBucket.roth += taken
        if (age < 59) rothEarnings += earnings
        remaining -= taken
        continue
      }
      const { taken, gains } = take(next, nextBasis, g.idx, remaining)
      withdrawalsByBucket[g.bucket] += taken
      realizedGains += gains
      if (g.penalized) penalized += taken
      remaining -= taken
    }
    // Roth conversion: move pre-tax money (left after spending) into the first Roth account
    const pretaxLeft = pretax.reduce((sum, i) => sum + next[i], 0)
    const converted = convert > 0 && rothTarget >= 0 ? take(next, nextBasis, pretax, convert).taken : 0
    if (converted > 0) {
      next[rothTarget] += converted
      // Converted money counts as contributed (the five-year wait on each conversion isn't modeled)
      nextBasis[rothTarget] += converted
    }
    const extraPretax = withdrawalsByBucket.pretax - Math.min(rmd, need)
    return {
      balances: next,
      basis: nextBasis,
      /** Pre-tax money moved to Roth (taxable, no penalty) */
      converted,
      /** Pre-tax balance available for conversion after this year's withdrawals */
      pretaxLeft,
      withdrawalsByBucket,
      rmd,
      rmdReinvested,
      /** All pre-tax money taken out this year (taxable as ordinary income). */
      pretaxWithdrawn: rmd + extraPretax,
      /** HSA money used for non-medical spending (taxable; 20% penalty before 65). */
      hsaNonMedical: withdrawalsByBucket.hsa - hsaMedical,
      /** Capital gains realized by selling taxable investments */
      realizedGains,
      /** Pre-tax withdrawals subject to the 10% early-withdrawal penalty */
      penalized,
      /** Roth earnings taken before 59½ (taxable as ordinary income, plus the 10% penalty) */
      rothEarnings,
      shortfall: remaining,
    }
  }

  const birthYear = startYear - plan.currentAge
  // Tax brackets are in TAX_CONFIG.year dollars; shift them if the projection starts in another year.
  const taxIndexAtStart = (1 + plan.assumptions.inflation) ** (startYear - TAX_CONFIG.year)

  // Annuity bought during the projection: fixed nominal payment (or one indexed to inflation)
  let annuity: { payment: number; priceLevelAtPurchase: number; taxableShare: number } | null = null
  const purchase = plan.annuityPurchase
  const afterTax = [...indexesIn('cash'), ...indexesIn('taxable')]
  // Yearly contributions that come off pay before income tax (today's dollars)
  const pretaxContributions = [...pretax, ...hsa].reduce((sum, i) => sum + accounts[i].annualContribution, 0)

  const endAge = planEndAge(plan)
  const years: YearResult[] = []
  // Filing status behind each year's MAGI (IRMAA uses the status of the return two years earlier)
  const magiStatus: FilingStatus[] = []
  // Roth conversion window (your ages); 0 = retirement age / the year before RMDs start
  const conv = plan.rothConversion
  // Spending guardrails state
  const rule = plan.spendingRule
  let spendingFactor = 1
  let initialRate: number | null = null
  // Guardrails start once retired and every benefit the household gets has started, spousal top-ups included
  const benefitStarts = Object.values(benefitStartAges(plan)).filter(Number.isFinite)
  const guardrailStart = Math.max(plan.retirementAge, ...benefitStarts)
  const convFrom = conv.fromAge || plan.retirementAge
  const convTo = conv.toAge || rmdStartAge(startYear - plan.currentAge) - 1
  // 529 balances for big expenses (nominal), used first for their own expense
  const funds529 = plan.bigExpenses.map((e) => (e.kind === 'college' ? e.saved529 : 0))
  // Months of benefits the earnings limit has withheld from each person, credited back at full retirement age
  const { fullRetirementAge, earningsLimit, earningsWithholdingRate } = TAX_CONFIG.socialSecurity
  const withheldMonths = { you: 0, spouse: 0 }
  const socialSecurityPeople = [
    { who: 'you', offset: 0, claimAge: plan.socialSecurityClaimAge, pay: plan.annualPay },
    { who: 'spouse', offset: spouseOffset(plan), claimAge: plan.spouseClaimAge, pay: plan.spouseAnnualPay },
  ] as const
  let depletionAge: number | null = null
  let balanceAtRetirement = total()
  let balanceAtRetirementReal = balanceAtRetirement
  // Price level relative to today: 1 now, 1.025 after one year of 2.5% inflation, ...
  let priceLevel = 1

  for (let age = plan.currentAge; age <= endAge; age++) {
    const t = age - plan.currentAge
    const retired = age >= plan.retirementAge
    const market = marketFor(t, retired)
    const startBalance = total()
    const startBalanceReal = startBalance / priceLevel
    const startPriceLevel = priceLevel
    const startByBucketReal = emptyBuckets()
    balances.forEach((b, i) => (startByBucketReal[bucketOf[i]] += b / priceLevel))

    if (age === plan.retirementAge) {
      balanceAtRetirement = startBalance
      balanceAtRetirementReal = startBalanceReal
    }

    // Buy the annuity at the start of the purchase year (after recording the start balance)
    let annuityPremium = 0
    let purchaseGains = 0
    if (purchase.enabled && age === purchase.purchaseAge) {
      const sources = purchase.fundedFrom === 'pretax' ? pretax : afterTax
      const bought = take(balances, basis, sources, purchase.amount * priceLevel)
      annuityPremium = bought.taken
      purchaseGains = bought.gains
      const payment = annuityPremium * payoutRate(purchase, plan.filingStatus)
      annuity = {
        payment,
        priceLevelAtPurchase: priceLevel,
        taxableShare: annuityTaxableShare(purchase.fundedFrom, age, plan.filingStatus, annuityPremium, payment),
      }
    }
    const annuityIncome = annuity
      ? annuity.payment * (purchase.inflationAdjusted ? priceLevel / annuity.priceLevelAtPurchase : 1)
      : 0

    const household = householdAt(plan, age)
    // Big expenses this year: the 529 pays its own expense first; the rest comes from savings
    let bigExpenses = 0
    let bigExpensesFrom529 = 0
    plan.bigExpenses.forEach((e, i) => {
      const cost = expenseAt(plan, e, age) * priceLevel * (1 + e.excessInflation) ** t
      const from529 = Math.min(funds529[i], cost)
      funds529[i] -= from529
      bigExpenses += cost
      bigExpensesFrom529 += from529
    })
    const bigFromSavings = bigExpenses - bigExpensesFrom529
    let spending = bigFromSavings
    let healthcare = 0
    let irmaa = 0
    let longTermCare = 0
    // Social Security, in today's dollars until it's totalled
    let ssIncome = 0
    // From full retirement age, withheld months count as if the benefit had been claimed that much later
    const creditedAge = (p: (typeof socialSecurityPeople)[number]) =>
      age + p.offset >= fullRetirementAge && withheldMonths[p.who] > 0 ? Math.min(p.claimAge + withheldMonths[p.who] / 12, fullRetirementAge) : p.claimAge
    const benefits = socialSecurityByPerson(plan, age, { you: creditedAge(socialSecurityPeople[0]), spouse: creditedAge(socialSecurityPeople[1]) })
    for (const p of socialSecurityPeople) {
      let benefit = benefits[p.who]
      if (benefit <= 0) continue
      if (age + p.offset < fullRetirementAge && !retired) {
        const withheld = p.pay > 0 ? Math.min(benefit, Math.max(p.pay - earningsLimit, 0) * earningsWithholdingRate) : benefit
        withheldMonths[p.who] += (withheld / benefit) * 12
        benefit -= withheld
      }
      ssIncome += benefit
    }
    ssIncome *= priceLevel
    let other = { amount: 0, taxable: 0, taxableRetirement: 0 }
    if (retired) {
      const healthcareToday = household.livingAges.reduce((sum, a) => sum + healthcarePerPerson(plan, a), 0)
      const healthLevel = priceLevel * (1 + plan.healthcare.excessInflation) ** t
      // Medicare surcharges: each person 65+ pays by the household MAGI from two years earlier (retired years only)
      const lookback = years[t - 2]
      const onMedicare = household.livingAges.filter((a) => a >= TAX_CONFIG.medicare.eligibilityAge).length
      if (lookback && lookback.magi > 0 && onMedicare > 0) {
        irmaa = irmaaPerPersonYearly(lookback.magi, magiStatus[t - 2], priceLevel * taxIndexAtStart) * onMedicare * healthLevel
      }
      longTermCare = longTermCareAt(plan, age) * healthLevel
      healthcare = healthcareToday * healthLevel + irmaa + longTermCare
      other = incomeAtAge(plan.incomeStreams, age, priceLevel, household.widowed)
      const planned = plan.annualSpending * (household.widowed ? plan.survivor.spendingShare : 1) * priceLevel
      if (rule.type === 'guardrails') {
        // Withdrawal rate this year at the current spending level (healthcare is never cut)
        // Big expenses are left out: a one-off cost shouldn't trigger a lasting cut (or set the starting rate)
        const fromSavings = Math.max(planned * spendingFactor + healthcare - (other.amount + ssIncome + annuityIncome), 0)
        const rate = startBalance > 0 ? fromSavings / startBalance : 0
        // The starting rate is set once Social Security is flowing (a benefit starting would look like a windfall)
        if (age < guardrailStart) initialRate = null
        else if (initialRate === null) initialRate = rate
        // Like Guyton–Klinger, no cuts in the last 15 years of the plan (the balance is meant to run down)
        else if (initialRate > 0 && rate > initialRate * (1 + rule.band) && endAge - age >= GUARDRAIL_NO_CUT_YEARS) {
          spendingFactor = Math.max(spendingFactor * (1 - rule.adjustment), rule.floor)
        } else if (initialRate > 0 && rate < initialRate * (1 - rule.band)) {
          spendingFactor = Math.min(spendingFactor * (1 + rule.adjustment), GUARDRAIL_CEILING)
        }
      }
      spending = planned * spendingFactor + healthcare + bigFromSavings
    }
    const income = other.amount + ssIncome + annuityIncome
    // Negative when income exceeds spending; the surplus (after tax) is reinvested below
    const gap = spending - income
    const rmdRequired = requiredMinimumDistribution(
      age,
      birthYear,
      pretax.reduce((sum, i) => sum + balances[i], 0),
    )

    // Withdrawals and tax depend on each other (pre-tax withdrawals are taxable, and the
    // tax is paid from savings), so repeat until the tax settles. Converges in a few
    // passes because the marginal rate is well below 100%.
    let tax = 0
    let federalTax = 0
    let stateTax = 0
    let taxableIncome = 0
    let federalBracket = 0
    let taxableOrdinary = 0
    let capitalGains = 0
    let earlyWithdrawalPenalty = 0
    let magi = 0
    let conversion = 0
    // Qualified dividends from brokerage accounts (taxed in retirement; reinvested, so they add to basis)
    const dividends = balances.reduce((sum, b, i) => sum + (isTaxable[i] ? b * QUALIFIED_DIVIDEND_YIELD : 0), 0)
    let draw = drawDown(balances, basis, Math.max(gap, 0), rmdRequired, healthcare, age, 0, !retired)
    const taxPriceLevel = priceLevel * taxIndexAtStart
    // Pay of everyone still alive and working. It's only known when each of them has it entered: 0 means "not
    // entered", so one person's pay alone would understate the household's.
    const youWork = !(household.widowed && plan.survivor.whoDies === 'you')
    const spouseWorks = plan.filingStatus === 'married' && !(household.widowed && plan.survivor.whoDies === 'spouse')
    const pays = [...(youWork ? [plan.annualPay] : []), ...(spouseWorks ? [plan.spouseAnnualPay] : [])]
    const payKnown = !retired && pays.length > 0 && pays.every((p) => p > 0)
    // Taxable pay: pre-tax and HSA contributions come off first
    const wages = payKnown ? Math.max(pays.reduce((sum, p) => sum + p, 0) - pretaxContributions, 0) * priceLevel : 0
    // Benefits received while working: the tax they add on top of pay (22% of the taxable 85% when pay isn't known)
    const benefitTax = { federal: 0, state: 0 }
    if (!retired && ssIncome > 0) {
      if (!payKnown) {
        benefitTax.federal = WORKING_YEARS_ORDINARY_RATE * MAX_TAXABLE_SOCIAL_SECURITY * ssIncome
      } else {
        const seniors = household.livingAges.filter((a) => a >= 65).length
        const federalWith = (socialSecurity: number) =>
          federalIncomeTax({ ordinaryIncome: wages, socialSecurity, age, year: startYear + t, status: household.taxStatus, priceLevel: taxPriceLevel, seniors }).tax
        const stateWith = (taxableSs: number) =>
          stateIncomeTax({
            state: plan.state,
            status: household.taxStatus,
            age: Math.max(...household.livingAges),
            ordinaryIncome: wages,
            retirementIncome: 0,
            taxableSocialSecurity: taxableSs,
            retirementExclusionPerPerson: plan.stateRetirementExclusion,
            priceLevel: taxPriceLevel,
          })
        benefitTax.federal = federalWith(ssIncome) - federalWith(0)
        benefitTax.state = stateWith(taxableSocialSecurity(wages, ssIncome, household.taxStatus)) - stateWith(0)
      }
    }
    if (retired) {
      const annuityTaxable = annuityIncome * (annuity?.taxableShare ?? 0)
      const converting = conv.enabled && age >= convFrom && age <= convTo
      const seniors = household.livingAges.filter((a) => a >= 65).length
      const federalFor = (ordinaryIncome: number, gains: number) =>
        federalIncomeTax({
          ordinaryIncome,
          capitalGains: gains,
          socialSecurity: ssIncome,
          age,
          year: startYear + t,
          status: household.taxStatus,
          priceLevel: taxPriceLevel,
          seniors,
        })
      for (let pass = 0; pass < 25; pass++) {
        const baseOrdinary = draw.pretaxWithdrawn + draw.hsaNonMedical + draw.rothEarnings + other.taxable + annuityTaxable
        const ordinaryIncome = baseOrdinary + draw.converted
        capitalGains = draw.realizedGains + dividends + purchaseGains
        const result = federalFor(ordinaryIncome, capitalGains)
        earlyWithdrawalPenalty = EARLY_PENALTY * (draw.penalized + draw.rothEarnings)
        const hsaPenalty = age < TAX_CONFIG.medicare.eligibilityAge ? HSA_PENALTY * draw.hsaNonMedical : 0
        const state = stateIncomeTax({
          state: plan.state,
          status: household.taxStatus,
          // State age rules (retirement-income exemptions): the oldest person alive
          age: Math.max(...household.livingAges),
          // States tax capital gains as ordinary income
          ordinaryIncome: ordinaryIncome + capitalGains,
          retirementIncome: draw.pretaxWithdrawn + draw.converted + other.taxableRetirement + annuityTaxable,
          taxableSocialSecurity: taxableSocialSecurity(ordinaryIncome + capitalGains, ssIncome, household.taxStatus),
          retirementExclusionPerPerson: plan.stateRetirementExclusion,
          priceLevel: taxPriceLevel,
        })
        taxableIncome = result.taxableIncome
        taxableOrdinary = result.taxableOrdinary
        magi = result.agi
        federalTax = result.tax + hsaPenalty + earlyWithdrawalPenalty
        stateTax = state

        // Conversion that fills the chosen bracket (and stays under IRMAA if asked), given this pass's withdrawals
        let nextConversion = 0
        if (converting) {
          const available = draw.pretaxLeft
          const target = bracketTop(conv.fillToRate, household.taxStatus, taxPriceLevel)
          nextConversion = solveIncreasing((c) => federalFor(baseOrdinary + c, capitalGains).taxableOrdinary, target, available)
          // Income at 63+ sets Medicare premiums two years later
          if (conv.stayUnderIrmaa && Math.max(...household.livingAges) >= 63) {
            const cap = irmaaFirstThreshold(household.taxStatus, taxPriceLevel) * 0.99
            nextConversion = Math.min(nextConversion, solveIncreasing((c) => federalFor(baseOrdinary + c, capitalGains).agi, cap, available))
          }
        }

        const settled = Math.abs(federalTax + stateTax - tax) < 0.5 && Math.abs(nextConversion - conversion) < 1
        tax = federalTax + stateTax
        conversion = nextConversion
        if (settled) break
        draw = drawDown(balances, basis, Math.max(gap + tax, 0), rmdRequired, healthcare, age, conversion)
      }
      federalBracket = marginalRate(taxableOrdinary, household.taxStatus, taxPriceLevel)
    } else if (gap + benefitTax.federal + benefitTax.state > 0) {
      // A big expense while working: tax on what it takes out of savings, paid from savings too. An RMD while
      // working stays untaxed, like the rest of working years (tax on pay isn't modeled), so only the extra pre-tax counts.
      stateTax = benefitTax.state
      for (let pass = 0; pass < 25; pass++) {
        const ordinary = draw.pretaxWithdrawn - draw.rmd + draw.hsaNonMedical + draw.rothEarnings
        earlyWithdrawalPenalty = EARLY_PENALTY * (draw.penalized + draw.rothEarnings)
        const hsaPenalty = age < TAX_CONFIG.medicare.eligibilityAge ? HSA_PENALTY * draw.hsaNonMedical : 0
        capitalGains = draw.realizedGains
        federalTax =
          benefitTax.federal +
          WORKING_YEARS_ORDINARY_RATE * ordinary +
          WORKING_YEARS_GAINS_RATE * capitalGains +
          earlyWithdrawalPenalty +
          hsaPenalty
        // Added on top of pay, which isn't modeled
        taxableIncome = ordinary + capitalGains
        federalBracket = ordinary > 0 ? WORKING_YEARS_ORDINARY_RATE : 0
        const settled = Math.abs(federalTax + stateTax - tax) < 0.5
        tax = federalTax + stateTax
        if (settled) break
        draw = drawDown(balances, basis, Math.max(gap + tax, 0), rmdRequired, 0, age, 0, true)
      }
    } else {
      // Working, with benefits covering their own tax and any big expense
      federalTax = benefitTax.federal
      stateTax = benefitTax.state
      tax = federalTax + stateTax
    }
    magiStatus[t] = household.taxStatus
    balances.splice(0, balances.length, ...draw.balances)
    basis.splice(0, basis.length, ...draw.basis)
    const surplus = Math.max(-(gap + tax), 0)
    balances[firstTaxable] += surplus
    basis[firstTaxable] += surplus
    // Reinvested dividends raise the basis of each brokerage account
    balances.forEach((b, i) => {
      if (isTaxable[i]) basis[i] += b * QUALIFIED_DIVIDEND_YIELD
    })
    if (draw.shortfall > 0.005 && depletionAge === null) depletionAge = age

    // Growth, then year-end contributions while working (HSA contributions stop at Medicare age)
    let contributions = 0
    accounts.forEach((acc, i) => {
      balances[i] *= bucketOf[i] === 'cash' ? 1 + market.inflation : (1 + market.return) * (1 - fee)
      const hsaClosed = bucketOf[i] === 'hsa' && age >= TAX_CONFIG.medicare.eligibilityAge
      if (!retired && !hsaClosed) {
        const added = (acc.annualContribution + acc.employerMatch) * priceLevel
        balances[i] += added
        if (isTaxable[i]) basis[i] += added
        // Your own Roth contributions can come back out untaxed; a match can't
        if (bucketOf[i] === 'roth') basis[i] += acc.annualContribution * priceLevel
        contributions += added
      }
    })

    // 529s grow with your investments and get their contributions until their expense starts
    plan.bigExpenses.forEach((e, i) => {
      if (e.kind !== 'college') return
      funds529[i] *= (1 + market.return) * (1 - fee)
      // From your pay, so only while working; year-end, so the last one lands just before the first year of college
      if (!retired && age < expenseStartAge(plan, e)) funds529[i] += e.yearly529 * priceLevel
    })

    priceLevel *= 1 + market.inflation
    const balance = total()

    years.push({
      age,
      year: startYear + t,
      priceLevel: startPriceLevel,
      startBalance,
      startBalanceReal,
      balance,
      balanceReal: balance / priceLevel,
      contributions,
      withdrawal: Object.values(draw.withdrawalsByBucket).reduce((sum, w) => sum + w, 0),
      rmd: draw.rmd,
      rmdReinvested: draw.rmdReinvested,
      withdrawalsByBucket: draw.withdrawalsByBucket,
      startByBucketReal,
      income,
      otherIncome: other.amount,
      widowed: household.widowed,
      spouseAge: household.spouseAge,
      annuityIncome,
      annuityPremium,
      surplusReinvested: surplus,
      spending,
      healthcare,
      tax,
      federalTax,
      capitalGains,
      earlyWithdrawalPenalty,
      rothConversion: draw.converted,
      irmaa,
      longTermCare,
      bigExpenses,
      bigExpensesFrom529,
      spendingFactor: retired ? spendingFactor : 1,
      // Working years stay at 0, so the first retired years carry no surcharge from pay: stopping work lets you ask
      // Social Security to use your retired income instead (form SSA-44)
      magi: retired ? magi : 0,
      stateTax,
      taxableIncome,
      federalBracket,
    })
  }

  return { years, balanceAtRetirement, balanceAtRetirementReal, depletionAge, rmdStartAge: rmdStartAge(birthYear) }
}

/** Deterministic projection: the typical (median) return and average inflation every year. */
export function projectPlan(
  plan: Plan,
  startYear = new Date().getFullYear(),
  adjust?: MarketAdjust,
): ProjectionResult {
  const a = plan.assumptions
  // Typical (median) returns, so this path matches the middle of the Monte Carlo rather than beating it
  const pre = medianReturn(a.returnPreRetirement, a.volatilityPreRetirement)
  const post = medianReturn(a.returnPostRetirement, a.volatilityPostRetirement)
  return simulatePath(
    plan,
    withAdjust((_, retired) => ({ return: retired ? post : pre, inflation: a.inflation }), adjust),
    startYear,
  )
}

/**
 * Largest x in [0, max] with f(x) ≤ target, for f increasing (taxable income as a function of a conversion).
 * Newton steps on the local slope, which is 1 to ~1.85 (more Social Security becomes taxable).
 */
function solveIncreasing(f: (x: number) => number, target: number, max: number): number {
  if (max <= 0 || f(0) >= target) return 0
  if (f(max) <= target) return max
  let x = Math.min(target - f(0), max)
  for (let i = 0; i < 6; i++) {
    const fx = f(x)
    if (Math.abs(fx - target) < 1) break
    const slope = Math.max((f(x + 100) - fx) / 100, 1)
    x = Math.min(Math.max(x - (fx - target) / slope, 0), max)
  }
  // Never overshoot the target
  while (x > 0 && f(x) > target + 1) x = Math.max(x - (f(x) - target), 0)
  return x
}
