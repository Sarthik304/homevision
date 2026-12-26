import { describe, expect, it } from 'vitest'
import { fromStoredPlan, toStoredPlan } from './storedPlan'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const PLOT = { x: 0, y: -2, width: 9.144, height: 12.192 }

describe('toStoredPlan', () => {
  it('stores the rooms alone, as a plain list, while there is no north, no cut and no plot (what every design has always been)', () => {
    expect(toStoredPlan(INITIAL_ROOMS, null, null, null)).toBe(INITIAL_ROOMS)
    expect(toStoredPlan(INITIAL_ROOMS, undefined, undefined, undefined)).toBe(INITIAL_ROOMS)
    expect(toStoredPlan(INITIAL_ROOMS)).toBe(INITIAL_ROOMS)
  })

  it('adds the plot beside the rooms once it is set, with north and the cut when those are set too, and only what is set', () => {
    expect(toStoredPlan(INITIAL_ROOMS, null, null, PLOT)).toEqual({ rooms: INITIAL_ROOMS, plot: PLOT })
    expect(toStoredPlan(INITIAL_ROOMS, 40, 1.2, PLOT)).toEqual({ rooms: INITIAL_ROOMS, north: 40, cutHeight: 1.2, plot: PLOT })
    expect(toStoredPlan(INITIAL_ROOMS, 0, null, null)).toEqual({ rooms: INITIAL_ROOMS, north: 0 })
  })
})

describe('fromStoredPlan', () => {
  it('reads the plot back, to the same plot', () => {
    expect(fromStoredPlan(toStoredPlan(INITIAL_ROOMS, null, null, PLOT)).plot).toEqual(PLOT)
  })

  it('reads an old plain list, or a plan with north only, as having no plot', () => {
    expect(fromStoredPlan(INITIAL_ROOMS).plot).toBeNull()
    expect(fromStoredPlan({ rooms: INITIAL_ROOMS, north: 90 }).plot).toBeNull()
  })

  it('reads a plot that makes no sense as no plot, and keeps the rooms', () => {
    ;['wide', 12, [], { x: 1, y: 2, width: 0, height: 5 }, { width: 5, height: 5 }].forEach((plot) => {
      const read = fromStoredPlan({ rooms: INITIAL_ROOMS, plot })
      expect(read.plot).toBeNull()
      expect(read.rooms).toHaveLength(INITIAL_ROOMS.length)
    })
  })

  it('still cannot be used when the rooms are not rooms', () => {
    expect(fromStoredPlan({ plot: PLOT })).toBeNull()
  })
})
