import { describe, expect, it } from 'vitest'
import { DOUBLE_TAP_MS, DOUBLE_TAP_SLOP, isDoubleTap } from './doubleTap'

const tap = (time, x = 100, y = 100) => ({ time, x, y })

describe('isDoubleTap', () => {
  it('is false for the first tap, when there is nothing before it', () => {
    expect(isDoubleTap(null, tap(1000))).toBe(false)
    expect(isDoubleTap(undefined, tap(1000))).toBe(false)
  })

  it('is true for a second tap soon after the first, in the same place', () => {
    expect(isDoubleTap(tap(1000), tap(1200))).toBe(true)
    expect(isDoubleTap(tap(1000), tap(1000 + DOUBLE_TAP_MS))).toBe(true) // right at the limit
  })

  it('is false once too long has passed', () => {
    expect(isDoubleTap(tap(1000), tap(1000 + DOUBLE_TAP_MS + 1))).toBe(false)
    expect(isDoubleTap(tap(1000), tap(5000))).toBe(false)
  })

  it('allows a little wobble between the two taps, and no more', () => {
    expect(isDoubleTap(tap(1000), tap(1100, 100 + DOUBLE_TAP_SLOP - 1, 100))).toBe(true)
    expect(isDoubleTap(tap(1000), tap(1100, 100 + DOUBLE_TAP_SLOP + 1, 100))).toBe(false)
    expect(isDoubleTap(tap(1000), tap(1100, 400, 400))).toBe(false) // a tap somewhere else is a first tap again
  })

  it('counts distance in both directions', () => {
    expect(isDoubleTap(tap(1000), tap(1100, 100 + 30, 100 + 30))).toBe(false) // 42 px away, diagonally
    expect(isDoubleTap(tap(1000), tap(1100, 100 - 20, 100 - 20))).toBe(true)
  })

  it('is false for a tap that is dated before the first (a clock that went back)', () => {
    expect(isDoubleTap(tap(1000), tap(900))).toBe(false)
  })

  it('takes its own limits when given', () => {
    expect(isDoubleTap(tap(1000), tap(1600), { ms: 800 })).toBe(true)
    expect(isDoubleTap(tap(1000), tap(1100, 160, 100), { slop: 80 })).toBe(true)
  })
})
