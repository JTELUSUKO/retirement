import { describe, expect, it } from 'vitest'
import type { Plan } from '../engine'
import { basePlan } from '../engine/testFixtures'
import { stopsEarningEarly } from './socialSecurityNotes'

const couple: Plan = { ...basePlan, filingStatus: 'married', currentAge: 55, spouseCurrentAge: 55, socialSecurityAtFRA: 2000, spouseSocialSecurityAtFRA: 1500 }

describe('who stops earning before full retirement age', () => {
  it('names each person with an estimate who stops before 67', () => {
    expect(stopsEarningEarly(couple, 65)).toBe('both')
    expect(stopsEarningEarly(couple, 67)).toBeNull()
    // A spouse 3 years younger is still 64 when you retire at 67
    expect(stopsEarningEarly({ ...couple, spouseCurrentAge: 52 }, 67)).toBe('spouse')
    expect(stopsEarningEarly({ ...couple, filingStatus: 'single' }, 65)).toBe('you')
  })

  it('leaves out someone with no estimate of their own', () => {
    expect(stopsEarningEarly({ ...couple, socialSecurityAtFRA: 0 }, 65)).toBe('spouse')
    expect(stopsEarningEarly({ ...couple, spouseSocialSecurityAtFRA: 0 }, 65)).toBe('you')
    expect(stopsEarningEarly({ ...couple, socialSecurityAtFRA: 0, spouseSocialSecurityAtFRA: 0 }, 65)).toBeNull()
  })
})
