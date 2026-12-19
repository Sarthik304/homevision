import { describe, expect, it } from 'vitest'
import { MAX_STAIR_LENGTH, MIN_STAIR_WIDTH, STAIR_RISER, STAIR_STEPS, clampStair, insideRect, newStair, stairEdges, stairProgress, stairRampHeight, stairRect, stairSize, stairwellsFor, allStairs, stairwellOutlines } from './stairs'
import { STOREY_HEIGHT } from '../constants/levels'

const room = (extra = {}) => ({ id: 1, x: 2, y: 1, width: 6, height: 8, ...extra })
const stair = (extra = {}) => ({ id: 's', x: 1, y: 1, width: 1, length: 4, direction: 'n', ...extra })

describe('stair geometry', () => {
  it('risers add up to one storey', () => {
    expect(STAIR_STEPS * STAIR_RISER).toBeCloseTo(STOREY_HEIGHT, 9)
    expect(STAIR_RISER).toBeGreaterThan(0.15)
    expect(STAIR_RISER).toBeLessThan(0.2)
  })

  it('has a footprint that is width x length north-south and length x width east-west', () => {
    expect(stairSize(stair())).toEqual({ w: 1, h: 4 })
    expect(stairSize(stair({ direction: 's' }))).toEqual({ w: 1, h: 4 })
    expect(stairSize(stair({ direction: 'e' }))).toEqual({ w: 4, h: 1 })
    expect(stairSize(stair({ direction: 'w' }))).toEqual({ w: 4, h: 1 })
  })

  it('puts the footprint in house coordinates', () => {
    expect(stairRect(room(), stair())).toEqual({ x0: 3, y0: 2, x1: 4, y1: 6 })
  })

  it('starts a new stair in the middle of its room, and shrinks it to fit a small one', () => {
    const fresh = newStair(room(), 'n1')
    expect(fresh).toMatchObject({ id: 'n1', width: 1, length: 4.5, direction: 'n' })
    expect(fresh.x).toBeCloseTo((6 - 1) / 2, 6)
    expect(fresh.y).toBeCloseTo((8 - 4.5) / 2, 6)
    const small = newStair(room({ height: 3 }), 'n2')
    expect(small.length).toBeLessThanOrEqual(3 - 0.4 + 1e-9)
    expect(small.y).toBeGreaterThanOrEqual(0)
  })
})

describe('climbing', () => {
  const r = room()
  const rect = stairRect(r, stair()) // x 3-4, y 2-6, rising north (toward y = 2)

  it('is at the foot at the south end of a stair rising north and at the head at the north end', () => {
    expect(stairProgress(r, stair(), 3.5, 6)).toBe(0)
    expect(stairProgress(r, stair(), 3.5, 2)).toBe(1)
    expect(stairProgress(r, stair(), 3.5, 4)).toBeCloseTo(0.5, 9)
  })

  it('works the same whichever way the stair rises', () => {
    expect(stairProgress(r, stair({ direction: 's' }), 3.5, 2)).toBe(0)
    expect(stairProgress(r, stair({ direction: 's' }), 3.5, 6)).toBe(1)
    const east = stair({ direction: 'e' }) // footprint x 3-7, y 2-3
    expect(stairProgress(r, east, 3, 2.5)).toBe(0)
    expect(stairProgress(r, east, 7, 2.5)).toBe(1)
    expect(stairProgress(r, stair({ direction: 'w' }), 7, 2.5)).toBe(0)
  })

  it('does not go past the ends', () => {
    expect(stairProgress(r, stair(), 3.5, 20)).toBe(0)
    expect(stairProgress(r, stair(), 3.5, -20)).toBe(1)
  })

  it('climbs a full storey from foot to head', () => {
    expect(stairRampHeight(r, stair(), 3.5, 6)).toBe(0)
    expect(stairRampHeight(r, stair(), 3.5, 2)).toBeCloseTo(STOREY_HEIGHT, 9)
    expect(stairRampHeight(r, stair(), 3.5, 4)).toBeCloseTo(STOREY_HEIGHT / 2, 9)
  })

  it('knows when a point is on the flight', () => {
    expect(insideRect(rect, 3.5, 4)).toBe(true)
    expect(insideRect(rect, 5, 4)).toBe(false)
  })
})

describe('stairwells', () => {
  const lower = room({ id: 1, stairs: [stair()] })
  const upper = room({ id: 2, level: 1, x: 0, y: 0, width: 10, height: 10 })

  it('opens the floor above where the stairs come up', () => {
    expect(stairwellsFor([lower, upper], upper)).toEqual([{ x0: 3, y0: 2, x1: 4, y1: 6 }])
  })

  it('leaves the ground floor and rooms with no stairs below them alone', () => {
    expect(stairwellsFor([lower, upper], lower)).toEqual([])
    expect(stairwellsFor([room({ id: 3 }), upper], upper)).toEqual([])
  })

  it('cuts the opening to the room above, and drops it when the room is elsewhere', () => {
    const partial = room({ id: 4, level: 1, x: 3.5, y: 0, width: 5, height: 4 }) // covers half the stair
    expect(stairwellsFor([lower, partial], partial)).toEqual([{ x0: 3.5, y0: 2, x1: 4, y1: 4 }])
    const elsewhere = room({ id: 5, level: 1, x: 20, y: 20, width: 3, height: 3 })
    expect(stairwellsFor([lower, elsewhere], elsewhere)).toEqual([])
  })

  it('only opens up for stairs one floor down', () => {
    const second = room({ id: 6, level: 2, x: 0, y: 0, width: 10, height: 10 })
    expect(stairwellsFor([lower, upper, second], second)).toEqual([]) // the stair below it is on floor 0, not floor 1
  })

  it('lists every stair with its floor and footprint', () => {
    expect(allStairs([lower, upper])).toEqual([{ level: 0, room: lower, stair: lower.stairs[0], rect: { x0: 3, y0: 2, x1: 4, y1: 6 } }])
  })
})

describe('stairEdges', () => {
  const rect = { x0: 3, y0: 2, x1: 4, y1: 6 }

  it('names the head, foot and sides of a stair rising north', () => {
    const { head, foot, sides } = stairEdges(rect, 'n')
    expect(head).toMatchObject({ az: 2, bz: 2 }) // the north edge
    expect(foot).toMatchObject({ az: 6, bz: 6 }) // the south edge
    expect(sides.map((s) => s.ax)).toEqual([3, 4]) // west and east
  })

  it('swaps head and foot for the opposite direction, and sides for east-west', () => {
    expect(stairEdges(rect, 's').head).toMatchObject({ az: 6 })
    const east = stairEdges(rect, 'e')
    expect(east.head).toMatchObject({ ax: 4, bx: 4 })
    expect(east.foot).toMatchObject({ ax: 3, bx: 3 })
    expect(east.sides.map((s) => s.az)).toEqual([2, 6]) // north and south
  })
})

describe('clampStair', () => {
  const r = room() // 6 wide, 8 deep

  it('leaves a stair that fits as it is', () => {
    expect(clampStair(r, stair())).toEqual(stair())
  })

  it('keeps sizes within range and an unknown direction pointing north', () => {
    const clamped = clampStair(r, stair({ width: 0.1, length: 99, direction: 'up' }))
    expect(clamped.width).toBe(MIN_STAIR_WIDTH)
    expect(clamped.length).toBeLessThanOrEqual(MAX_STAIR_LENGTH)
    expect(clamped.direction).toBe('n')
  })

  it('keeps the footprint inside the room, however it is dragged', () => {
    const farRight = clampStair(r, stair({ x: 50, y: 50 })) // footprint 1 x 4 in a 6 x 8 room
    expect(farRight).toMatchObject({ x: 5, y: 4 })
    const farLeft = clampStair(r, stair({ x: -9, y: -9 }))
    expect(farLeft).toMatchObject({ x: 0, y: 0 })
  })

  it('moves a stair back inside when turning it makes it stick out', () => {
    const turned = clampStair(r, stair({ x: 5, y: 7.5, direction: 'e' })) // now 4 wide x 1 deep
    expect(turned.x).toBe(2)
    expect(turned.y).toBeCloseTo(7, 9)
  })
})

describe('stairwellOutlines', () => {
  const lower = room({ id: 1, x: 0, y: 0, width: 12, height: 12, stairs: [stair({ x: 8, y: 1, width: 3, length: 4, direction: 'n' })] }) // opening x 8-11, y 1-5
  const flat = (outline) => outline.map((p) => `${p.x},${p.y}`).join(' ')

  it('is a plain rectangle in a plain room', () => {
    const above = room({ id: 2, level: 1, x: 0, y: 0, width: 12, height: 12 })
    expect(stairwellOutlines([lower, above], above).map(flat)).toEqual(['8,1 11,1 11,5 8,5'])
  })

  it('leaves out the part over the notch of an L-shaped room above, making an L', () => {
    // notch: the top-right 4 wide x 2 deep, i.e. x 8-12, y 0-2: it covers the opening's top (y 1-2)
    const above = room({ id: 3, level: 1, x: 0, y: 0, width: 12, height: 12, shape: 'L', notchWidth: 4, notchHeight: 2 })
    const [outline] = stairwellOutlines([lower, above], above)
    expect(flat(outline)).toBe('8,2 11,2 11,5 8,5') // the opening spans the notch's full width, so it simply loses its top strip
  })

  it('makes an L-shaped opening when the notch takes a corner of it', () => {
    const above = room({ id: 3, level: 1, x: 0, y: 0, width: 12, height: 12, shape: 'L', notchWidth: 2, notchHeight: 2 }) // notch x 10-12, y 0-2
    const [outline] = stairwellOutlines([lower, above], above)
    expect(outline).toHaveLength(6)
    expect(flat(outline)).toBe('8,1 10,1 10,2 11,2 11,5 8,5')
  })

  it('drops an opening that lies wholly over the notch', () => {
    const above = room({ id: 3, level: 1, x: 0, y: 0, width: 12, height: 12, shape: 'L', notchWidth: 6, notchHeight: 8 }) // notch x 6-12, y 0-8
    expect(stairwellOutlines([lower, above], above)).toEqual([])
  })

  it('leaves an opening clear of the notch alone', () => {
    const above = room({ id: 3, level: 1, x: 0, y: 0, width: 12, height: 12, shape: 'L', notchWidth: 2, notchHeight: 2 })
    const away = { ...lower, stairs: [stair({ x: 1, y: 6, width: 1, length: 3 })] }
    expect(stairwellOutlines([away, above], above).map(flat)).toEqual(['1,6 2,6 2,9 1,9'])
  })
})
