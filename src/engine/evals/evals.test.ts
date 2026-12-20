import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { verdictFor } from '../../utils/levers'
import { TAX_CONFIG } from '../config/taxYear'
import { evaluatePlan } from '../evaluate'
import { applyScenario } from '../scenarios'
import { EVAL_CASES, NEVER_WORSE } from './cases'

/**
 * Engine evals. Run the fixed plans in cases.ts through the real engine (1,000 runs, seed 42, tax year pinned) and
 * compare with the saved numbers in golden.json. A failure means a number moved: read the table, decide whether the
 * change is intended (a tax update, a fixed bug) and, if so, save the new numbers:
 *
 *   UPDATE_EVALS=1 npm test -- src/engine/evals
 *
 * then review the golden.json diff in the commit.
 */
const GOLDEN = new URL('./golden.json', import.meta.url)

interface Result {
  /** Chance the money lasts, 0–1 */
  successRate: number
  verdict: string
  /** Age the average-returns projection runs out, or null */
  depletionAge: number | null
  /** Today's dollars */
  savingsAtRetirement: number
  leftTypical: number
  leftPoor: number
  lifetimeTax: number
}

const run = (id: string): Result => {
  const c = EVAL_CASES.find((x) => x.id === id)!
  // Like the app: a stress test goes through applyScenario first (the long-term-care one turns the care costs on there)
  const stress = c.stress ?? 'none'
  const plan = c.stress ? applyScenario(c.plan, { id: c.id, slot: 1, name: c.id, overrides: {}, stress }) : c.plan
  const e = evaluatePlan(plan, stress, TAX_CONFIG.year)
  if (e.issues.length > 0) throw new Error(`${id} has issues: ${e.issues.join('; ')}`)
  return {
    successRate: Math.round(e.successRate * 1000) / 1000,
    verdict: verdictFor(e.successRate),
    depletionAge: e.depletionAge,
    savingsAtRetirement: Math.round(e.savingsAtRetirement),
    leftTypical: Math.round(e.leftTypical),
    leftPoor: Math.round(e.leftPoor),
    lifetimeTax: Math.round(e.lifetimeTax),
  }
}

const results = new Map(EVAL_CASES.map((c) => [c.id, run(c.id)]))

interface Golden {
  taxYear: number
  cases: Record<string, Result>
}

if (process.env.UPDATE_EVALS) {
  const golden: Golden = { taxYear: TAX_CONFIG.year, cases: Object.fromEntries(results) }
  writeFileSync(GOLDEN, JSON.stringify(golden, null, 2) + '\n')
}

const golden = JSON.parse(readFileSync(GOLDEN, 'utf8')) as Golden

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const money = (n: number) => `$${n.toLocaleString('en-US')}`

describe('engine evals: saved numbers', () => {
  it('has a saved result for every case and none for a case that no longer exists', () => {
    expect(Object.keys(golden.cases).sort()).toEqual(EVAL_CASES.map((c) => c.id).sort())
  })

  it(`was saved for the tax year in use (${TAX_CONFIG.year})`, () => {
    expect(golden.taxYear).toBe(TAX_CONFIG.year)
  })

  for (const c of EVAL_CASES) {
    it(`${c.id}: ${c.about}`, () => {
      const got = results.get(c.id)!
      const want = golden.cases[c.id]
      expect(want, 'no saved result: run UPDATE_EVALS=1 npm test -- src/engine/evals').toBeDefined()
      const changes: string[] = []
      // Same seed, so the chance should repeat exactly; half a run's worth of slack for floating-point differences
      if (Math.abs(got.successRate - want.successRate) > 0.0005) changes.push(`chance it lasts ${pct(want.successRate)} → ${pct(got.successRate)}`)
      if (got.verdict !== want.verdict) changes.push(`verdict ${want.verdict} → ${got.verdict}`)
      if (got.depletionAge !== want.depletionAge) changes.push(`runs out at ${want.depletionAge ?? 'never'} → ${got.depletionAge ?? 'never'}`)
      for (const key of ['savingsAtRetirement', 'leftTypical', 'leftPoor', 'lifetimeTax'] as const) {
        // Within 0.1% (or a few dollars on small amounts)
        if (Math.abs(got[key] - want[key]) > Math.max(5, Math.abs(want[key]) * 0.001)) changes.push(`${key} ${money(want[key])} → ${money(got[key])}`)
      }
      expect(changes, `${c.id} changed:\n  ${changes.join('\n  ')}`).toEqual([])
    })
  }
})

describe('engine evals: rules that must always hold', () => {
  for (const { better, worse, why } of NEVER_WORSE) {
    it(`${better} never scores lower than ${worse} (${why})`, () => {
      expect(results.get(better)!.successRate).toBeGreaterThanOrEqual(results.get(worse)!.successRate)
    })
  }

  it('every stress test lowers the chance, so none is silently doing nothing', () => {
    const base = results.get('retiree-base')!.successRate
    for (const c of EVAL_CASES.filter((x) => x.stress)) expect(results.get(c.id)!.successRate, c.id).toBeLessThan(base)
  })

  it('the savings ladder covers all three verdicts, so a shifted line is noticed', () => {
    const verdicts = ['retiree-thin', 'retiree-middle', 'retiree-comfortable'].map((id) => results.get(id)!.verdict)
    expect(verdicts).toEqual(['at-risk', 'borderline', 'strong'])
  })

  it('every success rate is a chance between 0 and 1', () => {
    for (const [id, r] of results) expect(r.successRate, id).toBeGreaterThanOrEqual(0)
    for (const [id, r] of results) expect(r.successRate, id).toBeLessThanOrEqual(1)
  })

  it('a plan that runs out on average returns also fails in most random runs', () => {
    for (const [id, r] of results) if (r.depletionAge !== null) expect(r.successRate, id).toBeLessThan(0.5)
  })
})
