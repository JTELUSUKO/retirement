import { describe, expect, it } from 'vitest'
import { projectPlan, runMonteCarlo, TAX_CONFIG } from '../engine'
import { basePlan } from '../engine/testFixtures'
import type { Plan } from '../engine'
import { claimsWhileWorking, earningsLimitApplies, HEAT_BANDS, heatBand, heatCellPatch, heatCheer, heatDelta, heatKey, heatmapGrid, heatPayNote, heatUndoPatch, nearestStrong, showsClaimingWhileWorking, showsRetiringEarly } from './heatmap'
import { verdictFor } from './levers'

const plan: Plan = { ...basePlan, currentAge: 55, retirementAge: 65, lifeExpectancy: 95, socialSecurityClaimAge: 67, socialSecurityAtFRA: 2500 }
const cellOf = (p: Plan, retire: number, claim: number) => heatmapGrid(p).cells.find((c) => c.key === heatKey(retire, claim))!

describe('heatmap grid', () => {
  it('runs from your age to 70 by every claiming age, highest claiming age first', () => {
    const { retireAges, claimAges, cells } = heatmapGrid(plan)
    expect([retireAges[0], retireAges.at(-1)]).toEqual([55, 70])
    expect(claimAges[0]).toBe(TAX_CONFIG.socialSecurity.latestClaimAge)
    expect(claimAges.at(-1)).toBe(TAX_CONFIG.socialSecurity.earliestClaimAge)
    expect(cells).toHaveLength(16 * 9)
  })

  it("the plan's own cell is exactly the plan, so it matches the headline chance", () => {
    const cell = cellOf(plan, 65, 67)
    expect(runMonteCarlo(cell.plan!).successRate).toBe(runMonteCarlo(plan).successRate)
  })

  it('stops before the plan ends and keeps a retirement age past 70', () => {
    expect(heatmapGrid({ ...plan, retirementAge: 60, lifeExpectancy: 66 }).retireAges.at(-1)).toBe(65)
    const late = heatmapGrid({ ...plan, currentAge: 60, retirementAge: 74 }).retireAges
    expect([late[0], late.at(-1)]).toEqual([60, 74])
  })

  it('a young plan shows at most 16 columns, around its retirement age', () => {
    const { retireAges } = heatmapGrid({ ...plan, currentAge: 30, retirementAge: 50, socialSecurityClaimAge: 67 })
    expect(retireAges).toHaveLength(16)
    expect([retireAges[0], retireAges.at(-1)]).toEqual([45, 60])
  })

  it("leaves out claiming ages already past, but keeps the plan's own", () => {
    const { claimAges } = heatmapGrid({ ...plan, currentAge: 66, retirementAge: 66, socialSecurityClaimAge: 62 })
    expect(claimAges).toEqual([70, 69, 68, 67, 66, 62])
  })

  it('notices a claim while still working, not one at or after retiring', () => {
    expect(claimsWhileWorking(plan, 67, 62)).toBe(true)
    expect(claimsWhileWorking(plan, 67, 67)).toBe(false)
    expect(claimsWhileWorking(plan, 62, 67)).toBe(false)
    expect(showsClaimingWhileWorking(heatmapGrid(plan), plan)).toBe(true)
  })

  it("notices a spouse's benefit that starts while you still work, by your age at the time", () => {
    // Your spouse is 5 years older: claiming at 65 is your age 60
    const couple: Plan = { ...plan, filingStatus: 'married', spouseCurrentAge: 60, spouseClaimAge: 65, spouseSocialSecurityAtFRA: 1500 }
    expect(claimsWhileWorking(couple, 67, 67)).toBe(true)
    expect(claimsWhileWorking(couple, 60, 67)).toBe(false)
    expect(claimsWhileWorking({ ...couple, spouseSocialSecurityAtFRA: 0 }, 67, 67)).toBe(false)
  })

  it('notices the earnings limit on a spousal top-up for a spouse with no benefit of their own', () => {
    // Your spouse is 5 years younger with no record: the top-up starts when you claim at 67, at their 62
    const couple: Plan = { ...plan, filingStatus: 'married', spouseCurrentAge: 50, spouseClaimAge: 62, spouseSocialSecurityAtFRA: 0 }
    expect(earningsLimitApplies(couple, 69, 67)).toBe(true)
    expect(claimsWhileWorking(couple, 69, 67)).toBe(true)
    // The engine does hold it back: without your spouse's pay entered, the top-up isn't paid before you retire
    const at67 = (p: Plan) => projectPlan(cellOf(p, 69, 67).plan!).years.find((y) => y.age === 67)!.income
    const nearer = { ...couple, currentAge: 66, spouseCurrentAge: 61 }
    expect(at67({ ...nearer, annualPay: 100_000, spouseAnnualPay: 1 })).toBeGreaterThan(at67(nearer))
    // No top-up without a benefit on your record, and none before you claim
    expect(earningsLimitApplies({ ...couple, socialSecurityAtFRA: 0 }, 69, 67)).toBe(false)
    expect(earningsLimitApplies(couple, 67, 67)).toBe(false)
  })

  it('times your spousal top-up, with no benefit of your own, by when your spouse claims', () => {
    // You have no record; your spouse is 5 years younger with a benefit, claiming at 67 (your 72)
    const couple: Plan = { ...plan, socialSecurityAtFRA: 0, filingStatus: 'married', spouseCurrentAge: 50, spouseClaimAge: 67, spouseSocialSecurityAtFRA: 2000 }
    expect(claimsWhileWorking(couple, 65, 62)).toBe(false)
    expect(earningsLimitApplies(couple, 65, 62)).toBe(false)
    // A spouse 2 years younger claims at 62, your 64: your top-up starts then, before you retire at 65
    const sooner = { ...couple, spouseCurrentAge: 53, spouseClaimAge: 62 }
    expect(claimsWhileWorking(sooner, 65, 62)).toBe(true)
    expect(earningsLimitApplies(sooner, 65, 62)).toBe(true)
    // Neither of you has a benefit: nothing starts
    const none = { ...couple, spouseSocialSecurityAtFRA: 0 }
    expect(claimsWhileWorking(none, 65, 62)).toBe(false)
    expect(earningsLimitApplies(none, 65, 62)).toBe(false)
    expect(claimsWhileWorking({ ...plan, socialSecurityAtFRA: 0 }, 65, 62)).toBe(false)
  })

  it('says whose missing pay makes the squares hold a benefit back in full, by each person\'s own pay', () => {
    const note = (p: Plan) => heatPayNote(heatmapGrid(p), p)
    // Single: claiming at 62 while working to 67 is held back
    expect(note({ ...plan, annualPay: 0 })).toMatch(/^Without pay in your plan/)
    expect(note({ ...plan, annualPay: 80_000 })).toBe('These squares use the pay in your plan.')
    // Married, your pay entered, your spouse's not: their benefit starts at 70, after any square's retirement, so
    // only yours can be held back and it uses your pay (the engine's tax rule, which needs both, would say otherwise)
    const couple: Plan = { ...plan, filingStatus: 'married', spouseCurrentAge: 55, spouseSocialSecurityAtFRA: 1500, spouseClaimAge: 70, annualPay: 80_000, spouseAnnualPay: 0 }
    expect(note(couple)).toBe('These squares use the pay in your plan.')
    // A spouse 5 years older claiming at 62 (your 57) is held back too
    const older: Plan = { ...couple, spouseCurrentAge: 60, spouseClaimAge: 62 }
    expect(note(older)).toMatch(/^Without your spouse’s pay in your plan, these squares assume their benefits/)
    expect(note({ ...older, annualPay: 0, spouseAnnualPay: 50_000 })).toMatch(/^Without your pay in your plan, these squares assume your benefits/)
    expect(note({ ...older, annualPay: 0 })).toMatch(/^Without your and your spouse’s pay/)
    expect(note({ ...older, spouseAnnualPay: 50_000 })).toBe('These squares use the pay in your plan.')
    // Nothing can be held back once every square claims at or after retiring
    const retired = { ...plan, currentAge: 67, retirementAge: 67, socialSecurityClaimAge: 67 }
    expect(note(retired)).toBeNull()
  })

  it('the pay note matches what the engine holds back while working', () => {
    // Married, your spouse 5 years older with no pay entered: their benefit at 62 (your 57) is held back in full
    const older: Plan = { ...plan, filingStatus: 'married', currentAge: 56, spouseCurrentAge: 61, spouseSocialSecurityAtFRA: 1500, spouseClaimAge: 62, annualPay: 80_000, spouseAnnualPay: 0 }
    const at57 = (p: Plan) => projectPlan(p).years.find((y) => y.age === 57)!.income
    expect(at57(older)).toBe(0)
    // With their own pay entered, part of it is paid, whatever your pay
    expect(at57({ ...older, spouseAnnualPay: 30_000 })).toBeGreaterThan(0)
    expect(at57({ ...older, annualPay: 0, spouseAnnualPay: 30_000 })).toBe(at57({ ...older, spouseAnnualPay: 30_000 }))
  })

  it('follows the survivor setting: no warning for a benefit the engine never pays', () => {
    // Your spouse is 2 years younger and would claim at 62 (your 64), while you work to 66 and claim at 67
    const couple: Plan = { ...plan, filingStatus: 'married', spouseCurrentAge: 53, spouseSocialSecurityAtFRA: 1500, spouseClaimAge: 62, annualPay: 0, spouseAnnualPay: 0 }
    expect(claimsWhileWorking(couple, 66, 67)).toBe(true)
    // They die at 58 (your 60), before claiming: nothing starts while you work, and your survivor benefit waits for your claim
    const widowed: Plan = { ...couple, survivor: { ...couple.survivor, enabled: true, whoDies: 'spouse', firstDeathAge: 58 } }
    expect(claimsWhileWorking(widowed, 66, 67)).toBe(false)
    expect(earningsLimitApplies(widowed, 66, 67)).toBe(false)
    expect(projectPlan(cellOf(widowed, 66, 67).plan!).years.filter((y) => y.age < 66).every((y) => y.income === 0)).toBe(true)
    // Claiming at 62 instead, your own benefit and then the survivor benefit start while you work
    expect(earningsLimitApplies(widowed, 66, 62)).toBe(true)
  })

  it('notices nothing when retiring now, with no working years left', () => {
    const now = { ...plan, currentAge: 66, retirementAge: 66, socialSecurityClaimAge: 62 }
    expect(claimsWhileWorking(now, 66, 62)).toBe(false)
  })

  it('a cell that claims while working counts the benefits paid before retiring', () => {
    const paid: Plan = { ...plan, currentAge: 62, retirementAge: 66, annualPay: 20_000 }
    const withPay = projectPlan(cellOf(paid, 66, 62).plan!).balanceAtRetirement
    const withheld = projectPlan(cellOf({ ...paid, annualPay: 0 }, 66, 62).plan!).balanceAtRetirement
    expect(withPay).toBeGreaterThan(withheld + 4 * 12 * 1_000)
  })

  it('notices retiring before full retirement age, only in cells that can be tested', () => {
    expect(showsRetiringEarly(heatmapGrid(plan), plan)).toBe(true)
    const at66 = { ...plan, currentAge: 66, retirementAge: 66 }
    expect(showsRetiringEarly(heatmapGrid(at66), at66)).toBe(true)
    const at67 = { ...plan, currentAge: 67, retirementAge: 67 }
    expect(showsRetiringEarly(heatmapGrid(at67), at67)).toBe(false)
    const grid = heatmapGrid(plan)
    const ruledOut = { ...grid, cells: grid.cells.map((c) => (c.retirementAge < 67 ? { ...c, plan: null } : c)) }
    expect(showsRetiringEarly(ruledOut, plan)).toBe(false)
  })

  it('notices a younger spouse who stops work before full retirement age when you do not', () => {
    // You're 67 and retire now or later; your spouse is 62 with a benefit of their own
    const couple: Plan = { ...plan, currentAge: 67, retirementAge: 68, filingStatus: 'married', spouseCurrentAge: 62, spouseSocialSecurityAtFRA: 1500 }
    expect(showsRetiringEarly(heatmapGrid(couple), couple)).toBe(true)
    const noBenefit = { ...couple, spouseSocialSecurityAtFRA: 0 }
    expect(showsRetiringEarly(heatmapGrid(noBenefit), noBenefit)).toBe(false)
  })

  it('a combination the plan rules out has no plan to simulate', () => {
    const annuity = { ...plan.annuityPurchase, enabled: true, amount: 100_000, purchaseAge: 66 }
    const withAnnuity = { ...plan, annuityPurchase: annuity }
    expect(cellOf(withAnnuity, 68, 67).plan).toBeNull()
    expect(cellOf(withAnnuity, 64, 67).plan).not.toBeNull()
  })
})

describe('applying a cell', () => {
  it('changes only the ages it moved, onto the latest plan', () => {
    const base = { ...plan, annuityPurchase: { ...plan.annuityPurchase, purchaseAge: 0 } }
    const latest = { ...base, annualSpending: 99_000 }
    expect(heatCellPatch(latest, base, cellOf(base, 60, 67))).toEqual({ retirementAge: 60 })
    expect(heatCellPatch(latest, base, cellOf(base, 65, 70))).toEqual({ socialSecurityClaimAge: 70 })
    expect(heatCellPatch(latest, base, cellOf(base, 65, 67))).toEqual({})
  })

  it('applying gives the plan the cell simulated, including an annuity bought at retirement', () => {
    const annuity = { ...plan.annuityPurchase, enabled: true, amount: 100_000, purchaseAge: 65 }
    const withAnnuity = { ...plan, annuityPurchase: annuity }
    const cell = cellOf(withAnnuity, 68, 70)
    const applied = { ...withAnnuity, ...heatCellPatch(withAnnuity, withAnnuity, cell) }
    expect(applied.annuityPurchase.purchaseAge).toBe(68)
    expect(runMonteCarlo(applied).successRate).toBe(runMonteCarlo(cell.plan!).successRate)
  })
})

describe('undoing a cell', () => {
  it('restores everything the cell changed, including an annuity bought at retirement', () => {
    const start = { ...plan, annuityPurchase: { ...plan.annuityPurchase, enabled: true, amount: 100_000, purchaseAge: 65 } }
    const patch = heatCellPatch(start, start, cellOf(start, 68, 70))
    const applied = { ...start, ...patch }
    expect(applied.annuityPurchase.purchaseAge).toBe(68)
    expect({ ...applied, ...heatUndoPatch(patch, start) }).toEqual(start)
  })

  it('touches only what the cell changed', () => {
    const base = { ...plan, annuityPurchase: { ...plan.annuityPurchase, purchaseAge: 0 } }
    const patch = heatCellPatch(base, base, cellOf(base, 65, 70))
    expect(heatUndoPatch(patch, base)).toEqual({ socialSecurityClaimAge: 67 })
  })
})

describe('a cell against the plan', () => {
  it('compares the percentages shown, either way', () => {
    expect(heatDelta(0.8, 0.7)).toEqual({ points: 10, same: false })
    expect(heatDelta(0.6, 0.7)).toEqual({ points: -10, same: false })
  })

  it('calls a difference within the noise about the same, in either direction', () => {
    expect(heatDelta(0.72, 0.7).same).toBe(true)
    expect(heatDelta(0.68, 0.7).same).toBe(true)
    expect(heatDelta(0.7, 0.7)).toEqual({ points: 0, same: true })
    expect(heatDelta(0.73, 0.7).same).toBe(false)
  })
})

describe('closest combination that reaches strong', () => {
  const grid = heatmapGrid(plan)
  const key = heatKey

  it('takes the fewest years of change, and the higher chance on a tie', () => {
    const values = { [key(70, 70)]: 0.99, [key(67, 67)]: 0.86, [key(65, 69)]: 0.9, [key(66, 67)]: 0.5 }
    const cell = nearestStrong(grid, values, plan)!
    expect([cell.retirementAge, cell.claimAge]).toEqual([65, 69])
  })

  it('judges a cell on the rounded percentage shown, like the headline', () => {
    expect(nearestStrong(grid, { [key(66, 62)]: 0.844 }, plan)).toBeNull()
    const cell = nearestStrong(grid, { [key(66, 62)]: 0.845 }, plan)!
    expect([cell.retirementAge, cell.claimAge]).toEqual([66, 62])
  })

  it('is null when nothing reaches strong', () => {
    expect(nearestStrong(grid, { [key(65, 67)]: 0.6 }, plan)).toBeNull()
    expect(nearestStrong(grid, {}, plan)).toBeNull()
  })
})

describe('encouragement', () => {
  it('celebrates reaching a better verdict', () => {
    expect(heatCheer(86, 64)).toEqual({ emoji: '🎉', text: 'Great result! This moves your plan from at risk to strong.' })
    expect(heatCheer(87, 84)!.text).toBe('Great result! This moves your plan from borderline to strong.')
    expect(heatCheer(81, 64)).toEqual({ emoji: '👍', text: 'Nice step forward. This moves your plan from at risk to borderline.' })
  })

  it('stays honest about a gain that leaves the verdict where it was', () => {
    expect(heatCheer(95, 90)!.text).toBe('Even stronger. This adds to your cushion.')
    expect(heatCheer(69, 60)!.text).toBe('A good gain, though still at risk.')
    expect(heatCheer(80, 72)!.text).toBe('A good gain, though still borderline.')
  })

  it('says nothing for a loss, no change, or a tiny gain, even a strong one', () => {
    expect(heatCheer(60, 64)).toBeNull()
    expect(heatCheer(64, 64)).toBeNull()
    expect(heatCheer(68, 64)).toBeNull()
    expect(heatCheer(86, 85)).toBeNull()
  })

  it('says nothing for a gain within the noise, even one that crosses a verdict line', () => {
    expect(heatCheer(85, 84)).toBeNull()
    expect(heatCheer(71, 69)).toBeNull()
  })

  it('never calls the choice itself right', () => {
    for (const [cell, plan] of [[86, 64], [81, 64], [95, 90], [69, 60]]) {
      expect(heatCheer(cell, plan)!.text).not.toMatch(/choice|choose|chose|should|right/i)
    }
  })
})

describe('heatmap colors', () => {
  it('cover every percentage, judged as rounded', () => {
    expect(HEAT_BANDS.at(-1)!.upTo).toBe(100)
    expect(heatBand(0).label).toBe('Under 50%')
    expect(heatBand(0.496).label).toBe('50–69%')
    expect(heatBand(0.845).label).toBe('85–94%')
    expect(heatBand(1).label).toBe('95%+')
  })

  it("change at the verdict's lines, so a color never disagrees with the verdict", () => {
    const [atRisk, borderline, strong] = [HEAT_BANDS[1].upTo, HEAT_BANDS[2].upTo, HEAT_BANDS[3].upTo]
    expect(verdictFor(atRisk / 100)).toBe('at-risk')
    expect(verdictFor((atRisk + 1) / 100)).toBe('borderline')
    expect(verdictFor(borderline / 100)).toBe('borderline')
    expect(verdictFor((borderline + 1) / 100)).toBe('strong')
    expect(verdictFor(strong / 100)).toBe('strong')
  })
})
