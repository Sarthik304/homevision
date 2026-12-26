import { describe, expect, it } from 'vitest'
import { METERS_PER_FOOT } from './units'
import { DEFAULT_GRID_STEP, gridLines, gridShift, gridSpacing, gridStepMetres, gridSteps, isGridStep, nearestGridLine } from './snapGrid'

const INCH = METERS_PER_FOOT / 12

describe('gridSteps', () => {
  it('offers 1, 3 and 6 inches on a plan in feet, yards or inches', () => {
    ;['ft', 'yd', 'in'].forEach((unit) => {
      const steps = gridSteps(unit)
      expect(steps.map((s) => s.label)).toEqual(['1 in', '3 in', '6 in'])
      expect(steps.map((s) => s.metres)).toEqual([0.0254, 0.0762, 0.1524])
      steps.forEach((s, i) => expect(s.metres).toBeCloseTo([1, 3, 6][i] * INCH, 9))
    })
  })

  it('offers 1, 5 and 10 centimetres on a plan in metres', () => {
    const steps = gridSteps('m')
    expect(steps.map((s) => s.label)).toEqual(['1 cm', '5 cm', '10 cm'])
    expect(steps.map((s) => s.metres)).toEqual([0.01, 0.05, 0.1])
  })

  it('keeps the same three keys whatever the unit, so the choice survives switching it', () => {
    expect(gridSteps('m').map((s) => s.key)).toEqual(gridSteps('ft').map((s) => s.key))
    expect(gridStepMetres('ft', 'coarse')).toBe(0.1524)
    expect(gridStepMetres('m', 'coarse')).toBe(0.1)
  })

  it('falls back to the middle step for a key it does not know', () => {
    expect(gridStepMetres('ft', 'huge')).toBe(0.0762)
    expect(DEFAULT_GRID_STEP).toBe('medium')
    expect(isGridStep('fine')).toBe(true)
    expect(isGridStep('huge')).toBe(false)
  })
})

describe('gridShift', () => {
  it('moves the start of a span onto the nearest line', () => {
    expect(gridShift(1.03, 3.03, 0.1)).toBeCloseTo(-0.03, 9)
    expect(gridShift(1.07, 3.07, 0.1)).toBeCloseTo(0.03, 9)
  })

  it('puts the end on the grid instead when that is the shorter move', () => {
    // 3.01 wide: the start is 0.04 from a line, the end only 0.03 from one
    expect(gridShift(0.96, 4.97, 0.1)).toBeCloseTo(0.03, 9)
    expect(gridShift(0.96, 4.97, 0.1) + 0.96).toBeCloseTo(0.99, 9)
  })

  it('does not move a span that is already on the grid', () => {
    expect(Math.abs(gridShift(0.3048, 4.8768, 0.0762))).toBeLessThan(1e-9)
  })
})

describe('nearestGridLine', () => {
  it('gives a clean number, without floating-point tails', () => {
    expect(nearestGridLine(0.2, 0.0762)).toBe(0.2286)
    expect(nearestGridLine(-0.11, 0.0762)).toBe(-0.0762)
  })
})

describe('gridSpacing', () => {
  it('draws no line closer than the minimum gap, from the snap step up', () => {
    // 20 pixels a metre, as the plan is at 100%: a 3 in step is 1.5 px, so the lines are 2 ft apart (12 px)
    const { minor, major } = gridSpacing('ft', 0.0762, 20)
    expect(minor).toBeCloseTo(24 * INCH, 9)
    expect(major).toBeCloseTo(120 * INCH, 9) // stronger lines every 10 ft
    expect(minor * 20).toBeGreaterThanOrEqual(8)
  })

  it('follows the snap step when it is already wide enough on the screen', () => {
    // zoomed in to 60 px a metre: 6 in is 9 px
    expect(gridSpacing('ft', 0.1524, 60).minor).toBeCloseTo(6 * INCH, 9)
    // a finer step is not drawn when it would be too tight: its lines come at the next rung
    expect(gridSpacing('ft', 0.0254, 60).minor).toBeCloseTo(6 * INCH, 9)
  })

  it('uses round metric lengths on a plan in metres', () => {
    expect(gridSpacing('m', 0.05, 20)).toEqual({ minor: 0.5, major: 5 })
    expect(gridSpacing('m', 0.1, 60)).toEqual({ minor: 0.5, major: 5 }) // 0.1 m is 6 px
  })

  it('never goes below the snap step, and has an answer however far out the plan is', () => {
    expect(gridSpacing('m', 0.1, 1e6).minor).toBe(0.1)
    const far = gridSpacing('ft', 0.0762, 0.001)
    expect(far.minor).toBeGreaterThan(0)
    expect(far.major).toBeGreaterThan(far.minor)
  })

  it('has the stronger lines on a whole number of the faint ones', () => {
    ;[5, 20, 60].forEach((pixels) =>
      ['m', 'ft'].forEach((unit) => {
        const { minor, major } = gridSpacing(unit, gridStepMetres(unit, 'medium'), pixels)
        expect(Math.abs(major / minor - Math.round(major / minor))).toBeLessThan(1e-6)
      })
    )
  })
})

describe('gridLines', () => {
  it('lists every line in a stretch, ends included, as clean numbers', () => {
    expect(gridLines(-0.1, 0.5, 0.2)).toEqual([0, 0.2, 0.4])
    expect(gridLines(0.2, 0.6, 0.2)).toEqual([0.2, 0.4, 0.6])
    expect(gridLines(0, 0.3048 * 3, 0.3048)).toEqual([0, 0.3048, 0.6096, 0.9144])
  })

  it('covers a stretch with no line in it with nothing', () => {
    expect(gridLines(0.05, 0.15, 0.2)).toEqual([])
  })
})
