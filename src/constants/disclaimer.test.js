import { describe, expect, it } from 'vitest'
import { DISCLAIMER, DISCLAIMER_SHORT } from './disclaimer'

describe('the accuracy note', () => {
  it('says what HomeVision is not, and what to do about it', () => {
    expect(DISCLAIMER).toMatch(/not a construction drawing/i)
    expect(DISCLAIMER).toMatch(/measure on site/i)
    expect(DISCLAIMER).toMatch(/architect/i)
  })

  it('has a short form that still says it, and is shorter', () => {
    expect(DISCLAIMER_SHORT).toMatch(/not a construction drawing/i)
    expect(DISCLAIMER_SHORT.length).toBeLessThan(DISCLAIMER.length)
  })
})
