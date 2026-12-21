import { describe, expect, it } from 'vitest'
import {
  MAX_STAIR_LENGTH,
  MAX_STAIR_WIDTH,
  MAX_TURNED_LENGTH,
  MIN_STAIR_WIDTH,
  STAIR_RISER,
  STAIR_STEPS,
  allStairs,
  ceilingOutlines,
  clampStair,
  heightOnFlights,
  insideRect,
  newStair,
  placeStair,
  snapBoxes,
  reshapeStair,
  stairEdges,
  stairFlights,
  stairOutline,
  stairParts,
  stairPath,
  partProgress,
  stairRails,
  stairColumn,
  spiralOpening,
  SPIRAL_CORE,
  stairRect,
  stairSize,
  stairSteps,
  stairTreadLines,
  STAIR_REACH,
  stairsReachOutside,
  stairwellOutlines,
  unionOutlines,
} from './stairs'
import { roomPointFromHouse, roomPointToHouse } from './sharedWalls'
import { STOREY_HEIGHT } from '../constants/levels'

const room = (extra = {}) => ({ id: 1, x: 2, y: 1, width: 6, height: 8, ...extra })
const stair = (extra = {}) => ({ id: 's', x: 1, y: 1, width: 1, length: 4, direction: 'n', ...extra })

// how far along a straight stair (or the first flight of a turned one) a point is, and how high above the floor its surface is there
const stairProgress = (rm, st, px, py) => partProgress(stairFlights(rm, st)[0], px, py)
const stairRampHeight = (rm, st, px, py) => heightOnFlights(stairFlights(rm, st), px, py)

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

// an outline as 'x,y x,y ...', starting from its top-left corner, so tests don't depend on where tracing began
const flat = (outline) => {
  const first = outline.reduce((best, p, i) => (p.x < outline[best].x || (p.x === outline[best].x && p.y < outline[best].y) ? i : best), 0)
  return [...outline.slice(first), ...outline.slice(0, first)].map((p) => `${p.x},${p.y}`).join(' ')
}

describe('stairwells', () => {
  const lower = room({ id: 1, stairs: [stair()] })
  const upper = room({ id: 2, level: 1, x: 0, y: 0, width: 10, height: 10 })

  it('opens the floor above where the stairs come up', () => {
    expect(stairwellOutlines([lower, upper], upper).map(flat)).toEqual(['3,2 4,2 4,6 3,6'])
  })

  it('leaves the ground floor and rooms with no stairs below them alone', () => {
    expect(stairwellOutlines([lower, upper], lower)).toEqual([])
    expect(stairwellOutlines([room({ id: 3 }), upper], upper)).toEqual([])
  })

  it('cuts the opening to the room above, and drops it when the room is elsewhere', () => {
    const partial = room({ id: 4, level: 1, x: 3.5, y: 0, width: 5, height: 4 }) // covers half the stair
    expect(stairwellOutlines([lower, partial], partial).map(flat)).toEqual(['0,2 0.5,2 0.5,4 0,4'])
    const elsewhere = room({ id: 5, level: 1, x: 20, y: 20, width: 3, height: 3 })
    expect(stairwellOutlines([lower, elsewhere], elsewhere)).toEqual([])
  })

  it('only opens up for stairs one floor down', () => {
    const second = room({ id: 6, level: 2, x: 0, y: 0, width: 10, height: 10 })
    expect(stairwellOutlines([lower, upper, second], second)).toEqual([]) // the stair below it is on floor 0, not floor 1
  })

  it('lists every stair with its floor, footprint and parts', () => {
    const [entry] = allStairs([lower, upper])
    expect(entry).toMatchObject({ level: 0, room: lower, stair: lower.stairs[0], rect: { x0: 3, y0: 2, x1: 4, y1: 6 } })
    expect(entry.flights).toEqual(stairFlights(lower, lower.stairs[0]))
  })
})

describe('stairwellOutlines around an L-shaped room', () => {
  const lower = room({ id: 1, x: 0, y: 0, width: 12, height: 12, stairs: [stair({ x: 8, y: 1, width: 3, length: 4, direction: 'n' })] }) // opening x 8-11, y 1-5

  it('is a plain rectangle in a plain room', () => {
    const above = room({ id: 2, level: 1, x: 0, y: 0, width: 12, height: 12 })
    expect(stairwellOutlines([lower, above], above).map(flat)).toEqual(['8,1 11,1 11,5 8,5'])
  })

  it('leaves out the part over the notch of an L-shaped room above', () => {
    // notch: the top-right 4 wide x 2 deep, i.e. x 8-12, y 0-2: it covers the opening's top (y 1-2)
    const above = room({ id: 3, level: 1, x: 0, y: 0, width: 12, height: 12, shape: 'L', notchWidth: 4, notchHeight: 2 })
    expect(stairwellOutlines([lower, above], above).map(flat)).toEqual(['8,2 11,2 11,5 8,5']) // the opening spans the notch's full width, so it simply loses its top strip
  })

  it('makes an L-shaped opening when the notch takes a corner of it', () => {
    const above = room({ id: 3, level: 1, x: 0, y: 0, width: 12, height: 12, shape: 'L', notchWidth: 2, notchHeight: 2 }) // notch x 10-12, y 0-2
    const outlines = stairwellOutlines([lower, above], above)
    expect(outlines).toHaveLength(1)
    expect(outlines[0]).toHaveLength(6)
    expect(flat(outlines[0])).toBe('8,1 10,1 10,2 11,2 11,5 8,5')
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

describe('unionOutlines', () => {
  const rect = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 })

  it('outlines a single rectangle by its four corners', () => {
    expect(unionOutlines([rect(1, 1, 3, 2)]).map(flat)).toEqual(['1,1 3,1 3,2 1,2'])
  })

  it('merges rectangles that meet into one outline, with no points along straight runs', () => {
    expect(unionOutlines([rect(0, 0, 1, 3), rect(1, 0, 3, 1)]).map(flat)).toEqual(['0,0 3,0 3,1 1,1 1,3 0,3'])
    expect(unionOutlines([rect(0, 0, 1, 1), rect(1, 0, 2, 1), rect(2, 0, 3, 1)]).map(flat)).toEqual(['0,0 3,0 3,1 0,1'])
  })

  it('keeps separate pieces apart', () => {
    expect(unionOutlines([rect(0, 0, 1, 1), rect(3, 3, 4, 4)])).toHaveLength(2)
  })

  it('stays inside the area it is limited to', () => {
    expect(unionOutlines([rect(0, 0, 4, 4)], [rect(1, 1, 2, 9)]).map(flat)).toEqual(['1,1 2,1 2,4 1,4'])
    expect(unionOutlines([rect(0, 0, 1, 1)], [rect(5, 5, 6, 6)])).toEqual([])
  })

  it('treats nearly equal edges as the same, so rounding noise leaves no slivers', () => {
    expect(unionOutlines([rect(0, 0, 1, 3), rect(1 + 1e-12, 0, 3, 1)]).map(flat)).toEqual(['0,0 3,0 3,1 1,1 1,3 0,3'])
  })
})

describe('L-shaped stairs', () => {
  // 1 m wide flights of 2.4 m with a 1 m landing: a 3.4 m square, going north and turning left
  const turned = (extra = {}) => stair({ width: 1, length: 2.4, direction: 'n', turn: 'left', x: 0, y: 0, ...extra })
  const box = (part) => [part.x0, part.y0, part.x1, part.y1].map((v) => Math.round(v * 1000) / 1000)

  it('has a square footprint of a flight plus a landing, whichever way it points', () => {
    ;['n', 'e', 's', 'w'].forEach((direction) => expect(stairSize(turned({ direction }))).toEqual({ w: 3.4, h: 3.4 }))
    expect(stairSize(stair({ turn: 'sideways' }))).toEqual({ w: 1, h: 4 }) // an unknown turn is a straight stair
  })

  it('is a flight, a landing and a second flight, going north and turning left', () => {
    const [first, landing, second] = stairParts(turned())
    expect(box(first)).toEqual([2.4, 1, 3.4, 3.4])
    expect(first.heading).toBe('n')
    expect(box(landing)).toEqual([2.4, 0, 3.4, 1])
    expect(landing.heading).toBe(null)
    expect(box(second)).toEqual([0, 0, 2.4, 1])
    expect(second.heading).toBe('w')
  })

  it('turns right as the mirror image', () => {
    const [first, landing, second] = stairParts(turned({ turn: 'right' }))
    expect(box(first)).toEqual([0, 1, 1, 3.4])
    expect(box(landing)).toEqual([0, 0, 1, 1])
    expect(box(second)).toEqual([1, 0, 3.4, 1])
    expect(second.heading).toBe('e')
  })

  it('swings round with its direction: going east and turning left ends heading north', () => {
    const [first, landing, second] = stairParts(turned({ direction: 'e' }))
    expect(box(first)).toEqual([0, 2.4, 2.4, 3.4])
    expect(first.heading).toBe('e')
    expect(box(landing)).toEqual([2.4, 2.4, 3.4, 3.4])
    expect(box(second)).toEqual([2.4, 0, 3.4, 2.4])
    expect(second.heading).toBe('n')
    expect(stairParts(turned({ direction: 's' })).map((p) => p.heading)).toEqual(['s', null, 'e'])
    expect(stairParts(turned({ direction: 'w' })).map((p) => p.heading)).toEqual(['w', null, 's'])
  })

  it('never overlaps itself, fills its L exactly and climbs the whole storey in the flights', () => {
    ;['n', 'e', 's', 'w'].forEach((direction) =>
      ['left', 'right'].forEach((turn) => {
        const parts = stairParts(turned({ direction, turn }))
        const area = parts.reduce((sum, p) => sum + (p.x1 - p.x0) * (p.y1 - p.y0), 0)
        expect(area).toBeCloseTo(2.4 + 1 + 2.4, 6) // a flight, the landing and a flight
        expect(unionOutlines(parts)[0]).toHaveLength(6)
        expect(parts.reduce((sum, p) => sum + p.steps, 0)).toBe(STAIR_STEPS)
        expect(parts[0].from).toBe(0)
        expect(parts[1].from).toBe(parts[0].to)
        expect(parts[2].from).toBe(parts[1].to)
        expect(parts[2].to).toBe(1)
      })
    )
  })

  it('climbs to the landing, stays level over it, and on to the top', () => {
    const r = room({ x: 0, y: 0 })
    const s = turned({ x: 1, y: 1 }) // footprint x 1-4.4, y 1-4.4; flight 1 is x 3.4-4.4, y 2-4.4
    expect(stairRampHeight(r, s, 3.9, 4.4)).toBe(0)
    expect(stairRampHeight(r, s, 3.9, 3.2)).toBeCloseTo(STOREY_HEIGHT / 4, 9)
    expect(stairRampHeight(r, s, 3.9, 2)).toBeCloseTo(STOREY_HEIGHT / 2, 9)
    expect(stairRampHeight(r, s, 3.9, 1.5)).toBeCloseTo(STOREY_HEIGHT / 2, 9) // the landing
    expect(stairRampHeight(r, s, 3.4, 1.5)).toBeCloseTo(STOREY_HEIGHT / 2, 9)
    expect(stairRampHeight(r, s, 2.2, 1.5)).toBeCloseTo((STOREY_HEIGHT * 3) / 4, 9) // half way along the second flight
    expect(stairRampHeight(r, s, 1, 1.5)).toBeCloseTo(STOREY_HEIGHT, 9)
  })

  it('is not there in the corner of its square that the L leaves empty', () => {
    const r = room({ x: 0, y: 0 })
    const s = turned({ x: 1, y: 1 })
    expect(stairRampHeight(r, s, 2, 4)).toBe(null) // beside the first flight
    expect(heightOnFlights(stairFlights(r, s), 2, 4)).toBe(null)
  })

  it('measures progress along the first flight', () => {
    const r = room({ x: 0, y: 0 })
    expect(stairProgress(r, turned({ x: 1, y: 1 }), 3.9, 4.4)).toBe(0)
    expect(stairProgress(r, turned({ x: 1, y: 1 }), 3.9, 2)).toBe(1)
  })

  it('builds a block per step, then a flat one for the landing, ending level with the floor above', () => {
    const steps = stairSteps(turned())
    expect(steps).toHaveLength(9 + 1 + 9)
    const flights = steps.filter((_, i) => i !== 9)
    expect(flights.map((b) => b.top)).toEqual(Array.from({ length: 18 }, (_, i) => (i + 1) * STAIR_RISER).map((v) => expect.closeTo(v, 9)))
    expect(steps[9].top).toBeCloseTo(STOREY_HEIGHT / 2, 9) // the landing
    expect(steps[8].top).toBeCloseTo(steps[9].top, 9) // the last step of the first flight is flush with it
    expect(Math.max(...steps.map((b) => b.top))).toBeCloseTo(STOREY_HEIGHT, 9)
  })

  it('builds a straight stair as 18 blocks, each one riser higher, going the way it climbs', () => {
    const steps = stairSteps(stair())
    expect(steps).toHaveLength(STAIR_STEPS)
    expect(steps[0]).toMatchObject({ x0: 0, x1: 1, y1: 4, top: STAIR_RISER }) // the foot is at the south end of a stair going north
    expect(steps[17]).toMatchObject({ y0: 0 })
    expect(steps[17].top).toBeCloseTo(STOREY_HEIGHT, 9)
    expect(stairSteps(stair({ direction: 'w' }))[0]).toMatchObject({ x1: 4 }) // going west starts at the east end
  })

  it('rails the open sides: along each flight on the slope and round the landing, level', () => {
    const rails = stairRails(turned())
    expect(rails).toHaveLength(6) // two per flight, and two round the landing
    const sloped = rails.filter((r) => Math.abs(r.by - r.ay) > 0.01)
    const level = rails.filter((r) => Math.abs(r.by - r.ay) < 1e-9)
    expect(sloped).toHaveLength(4)
    expect(level).toHaveLength(2)
    level.forEach((r) => expect(r.ay).toBeCloseTo(STOREY_HEIGHT / 2 + 0.9, 9))
    const lowest = Math.min(...rails.flatMap((r) => [r.ay, r.by]))
    const highest = Math.max(...rails.flatMap((r) => [r.ay, r.by]))
    expect(lowest).toBeCloseTo(0.9, 9)
    expect(highest).toBeCloseTo(STOREY_HEIGHT + 0.9, 9)
  })

  it('gives a straight stair a rail down each side, as before', () => {
    const rails = stairRails(stair())
    expect(rails).toHaveLength(2)
    rails.forEach((r) => {
      expect(Math.min(r.ay, r.by)).toBeCloseTo(0.9, 9)
      expect(Math.max(r.ay, r.by)).toBeCloseTo(STOREY_HEIGHT + 0.9, 9)
    })
  })

  it('outlines the whole as an L, and draws the steps of both flights', () => {
    expect(flat(stairOutline(turned()))).toBe('0,0 3.4,0 3.4,3.4 2.4,3.4 2.4,1 0,1')
    expect(stairTreadLines(turned())).toHaveLength(8 + 8)
    expect(stairTreadLines(stair())).toHaveLength(17)
  })

  it('draws the way up as a line bending round the landing', () => {
    const path = stairPath(turned())
    expect(path).toHaveLength(3)
    expect(path[1]).toEqual({ x: 2.9, y: 0.5 }) // the middle of the landing
    expect(path[0].x).toBeCloseTo(2.9, 9) // starts in the first flight, near its foot
    expect(path[0].y).toBeGreaterThan(2.9)
    expect(path[2].y).toBeCloseTo(0.5, 9) // ends in the second flight, near its head
    expect(path[2].x).toBeLessThan(0.7)
    expect(stairPath(stair())).toHaveLength(2)
  })
})

describe('U-shaped stairs', () => {
  // 1 m flights of 2.4 m, going north and coming back on the left: a footprint 2 m across and 3.4 m along
  const u = (extra = {}) => stair({ width: 1, length: 2.4, direction: 'n', turn: 'u-left', x: 0, y: 0, ...extra })
  const box = (part) => [part.x0, part.y0, part.x1, part.y1].map((v) => Math.round(v * 1000) / 1000)

  it('is two flights wide and a flight plus a landing long, whichever way it points', () => {
    expect(stairSize(u())).toEqual({ w: 2, h: 3.4 })
    expect(stairSize(u({ direction: 's' }))).toEqual({ w: 2, h: 3.4 })
    expect(stairSize(u({ direction: 'e' }))).toEqual({ w: 3.4, h: 2 })
    expect(stairSize(u({ direction: 'w', turn: 'u-right' }))).toEqual({ w: 3.4, h: 2 })
  })

  it('goes up one flight, across the landing and back down alongside, going north and coming back on the left', () => {
    const [first, landing, second] = stairParts(u())
    expect(box(first)).toEqual([1, 1, 2, 3.4])
    expect(first.heading).toBe('n')
    expect(box(landing)).toEqual([0, 0, 2, 1])
    expect(landing.heading).toBe(null)
    expect(box(second)).toEqual([0, 1, 1, 3.4])
    expect(second.heading).toBe('s')
  })

  it('comes back on the right as the mirror image', () => {
    const [first, landing, second] = stairParts(u({ turn: 'u-right' }))
    expect(box(first)).toEqual([0, 1, 1, 3.4])
    expect(box(landing)).toEqual([0, 0, 2, 1])
    expect(box(second)).toEqual([1, 1, 2, 3.4])
    expect(second.heading).toBe('s')
  })

  it('swings round with its direction, filling the footprint exactly in all eight arrangements', () => {
    ;['n', 'e', 's', 'w'].forEach((direction) =>
      ['u-left', 'u-right'].forEach((turn) => {
        const parts = stairParts(u({ direction, turn }))
        const { w, h } = stairSize(u({ direction, turn }))
        expect(parts.reduce((sum, p) => sum + (p.x1 - p.x0) * (p.y1 - p.y0), 0)).toBeCloseTo(w * h, 9) // flights + landing are the whole rectangle
        expect(unionOutlines(parts)[0]).toHaveLength(4)
        parts.forEach((p) => expect(p.x0 >= -1e-9 && p.y0 >= -1e-9 && p.x1 <= w + 1e-9 && p.y1 <= h + 1e-9).toBe(true))
        expect(parts[0].heading).toBe(direction)
        expect(parts[2].heading).toBe({ n: 's', e: 'w', s: 'n', w: 'e' }[direction]) // and the second flight climbs back the opposite way
        expect(parts.reduce((sum, p) => sum + p.steps, 0)).toBe(STAIR_STEPS)
      })
    )
  })

  it('climbs to the landing, level across it, and on to the top going back', () => {
    const r = room({ x: 0, y: 0 })
    const s = u({ x: 1, y: 1 }) // footprint x 1-3, y 1-4.4; flight 1 is x 2-3, flight 2 x 1-2, both y 2-4.4
    expect(stairRampHeight(r, s, 2.5, 4.4)).toBe(0)
    expect(stairRampHeight(r, s, 2.5, 3.2)).toBeCloseTo(STOREY_HEIGHT / 4, 9)
    expect(stairRampHeight(r, s, 2.5, 2)).toBeCloseTo(STOREY_HEIGHT / 2, 9)
    expect(stairRampHeight(r, s, 2, 1.5)).toBeCloseTo(STOREY_HEIGHT / 2, 9) // the landing, across both
    expect(stairRampHeight(r, s, 1.5, 3.2)).toBeCloseTo((STOREY_HEIGHT * 3) / 4, 9) // half way back down the second flight
    expect(stairRampHeight(r, s, 1.5, 4.4)).toBeCloseTo(STOREY_HEIGHT, 9)
  })

  it('builds a block per step in each flight and a flat one for the landing', () => {
    const steps = stairSteps(u())
    expect(steps).toHaveLength(9 + 1 + 9)
    expect(Math.max(...steps.map((b) => b.top))).toBeCloseTo(STOREY_HEIGHT, 9)
    expect(steps[9].top).toBeCloseTo(STOREY_HEIGHT / 2, 9)
  })

  it('rails both sides of each flight, including the line between them, and three sides of the landing', () => {
    const rails = stairRails(u())
    expect(rails).toHaveLength(2 + 2 + 3)
    expect(rails.filter((r) => Math.abs(r.by - r.ay) < 1e-9)).toHaveLength(3) // the landing's, level
  })

  it('has a one-piece rectangular outline, and fences the line between its flights', () => {
    expect(flat(stairOutline(u()))).toBe('0,0 2,0 2,3.4 0,3.4')
    const flights = stairFlights(room({ x: 0, y: 0 }), u({ x: 1, y: 1 })) // flight 1 x 2-3, flight 2 x 1-2, y 2-4.4
    const { foot, head, sides } = stairEdges(flights)
    expect(foot).toMatchObject({ ax: 2, bx: 3, az: 4.4, bz: 4.4 }) // you step on at the south end of the first flight...
    expect(head).toMatchObject({ ax: 1, bx: 2, az: 4.4, bz: 4.4 }) // ...and off at the south end of the second
    const divider = sides.find((s) => s.ax === 2 && s.bx === 2 && Math.abs(s.az - s.bz) > 1)
    expect(divider).toBeDefined() // the line between the flights is fenced
    expect(Math.abs(divider.bz - divider.az)).toBeCloseTo(2.4, 9)
    // the south side of the footprint is neither foot nor head... it is both, so nothing of it is fenced
    expect(sides.some((s) => s.az === 4.4 && s.bz === 4.4)).toBe(false)
  })

  it('draws the way up as a line up one flight, across the landing and down the other', () => {
    const path = stairPath(u())
    expect(path).toHaveLength(4)
    expect(path[1].x).toBeCloseTo(1.5, 9) // up the first flight's centre line to the middle of the landing...
    expect(path[1].y).toBeCloseTo(0.5, 9)
    expect(path[2].x).toBeCloseTo(0.5, 9) // ...across, and down the second's
    expect(path[2].y).toBeCloseTo(0.5, 9)
    expect(path[0].y).toBeGreaterThan(path[1].y)
    expect(path[3].y).toBeGreaterThan(path[2].y)
  })

  it('is limited by its own size, not by the room it is in', () => {
    const narrow = room({ width: 3, height: 9 })
    expect(clampStair(narrow, u({ width: 2 })).width).toBe(2) // two flights of 2 m, which then stand out past the room's walls
    expect(clampStair(narrow, u({ width: 9 })).width).toBe(MAX_STAIR_WIDTH)
    const short = room({ width: 9, height: 4 })
    expect(clampStair(short, u({ length: 5 })).length).toBe(5)
    expect(clampStair(short, u({ length: 9 })).length).toBe(MAX_TURNED_LENGTH)
  })

  it('reshapes between L, U and straight, keeping each flight\'s length when going between turned shapes', () => {
    expect(reshapeStair(stair({ length: 4.5 }), 'u-left')).toEqual({ turn: 'u-left', length: 2.25 })
    expect(reshapeStair(stair({ length: 2.4, turn: 'left' }), 'u-right')).toEqual({ turn: 'u-right', length: 2.4 })
    expect(reshapeStair(stair({ length: 2.4, turn: 'u-left' }), null)).toEqual({ turn: null, length: 4.8 })
  })
})

describe('spiral stairs', () => {
  // 1 m of tread round a 15 cm column: a circle 2.3 m across, going north, climbing clockwise
  const spiral = (extra = {}) => stair({ width: 1, direction: 'n', turn: 'spiral-right', x: 0, y: 0, ...extra })
  const R = SPIRAL_CORE + 1
  const at = (angleDegrees, radius = 0.65) => ({ x: R + radius * Math.cos((angleDegrees * Math.PI) / 180), y: R + radius * Math.sin((angleDegrees * Math.PI) / 180) })
  const heightAt = (s, angle, radius) => {
    const p = at(angle, radius)
    return heightOnFlights(stairFlights(room({ x: 0, y: 0 }), s), p.x, p.y)
  }

  it('is a square just holding the circle, whichever way it faces', () => {
    ;['n', 'e', 's', 'w'].forEach((direction) => expect(stairSize(spiral({ direction }))).toEqual({ w: 2 * R, h: 2 * R }))
    expect(stairSize(spiral({ width: 0.8 })).w).toBeCloseTo(2 * (SPIRAL_CORE + 0.8), 9)
  })

  it('is one curved part with a flight\'s worth of steps, going the way it is set to climb', () => {
    const [part] = stairParts(spiral())
    expect(part).toMatchObject({ kind: 'spiral', dir: 1, steps: STAIR_STEPS, from: 0, to: 1, r0: SPIRAL_CORE })
    expect(part.r1).toBeCloseTo(R, 9)
    expect(stairParts(spiral({ turn: 'spiral-left' }))[0].dir).toBe(-1)
  })

  it('starts the first step where you step on: heading north from the south, east from the west, and so on', () => {
    // the middle of the first step is half a step (10 degrees) round from where it starts
    const middleOfFirstStep = (direction) => {
      const [part] = stairParts(spiral({ direction }))
      const angle = part.start + part.dir * (Math.PI / 18)
      return Math.atan2(Math.sin(angle), Math.cos(angle))
    }
    expect(middleOfFirstStep('n')).toBeCloseTo(Math.PI / 2, 9) // straight down the page: south
    expect(Math.abs(middleOfFirstStep('e'))).toBeCloseTo(Math.PI, 9) // west
    expect(middleOfFirstStep('s')).toBeCloseTo(-Math.PI / 2, 9) // north
    expect(middleOfFirstStep('w')).toBeCloseTo(0, 9) // east
  })

  it('climbs a whole storey in one turn, round the way it winds, and is not there off the ring', () => {
    const s = spiral()
    const [part] = stairParts(s)
    const startDegrees = (part.start * 180) / Math.PI
    expect(heightAt(s, startDegrees + 1)).toBeCloseTo(0, 1)
    expect(heightAt(s, startDegrees + 180)).toBeCloseTo(STOREY_HEIGHT / 2, 1)
    expect(heightAt(s, startDegrees + 359)).toBeCloseTo(STOREY_HEIGHT, 1)
    expect(heightAt(s, 10, 0.05)).toBe(null) // in the column
    expect(heightAt(s, 10, 1.3)).toBe(null) // past the edge
    // anticlockwise, it rises the other way round
    const left = spiral({ turn: 'spiral-left' })
    const leftStart = (stairParts(left)[0].start * 180) / Math.PI
    expect(heightAt(left, leftStart - 90)).toBeCloseTo(STOREY_HEIGHT / 4, 1)
    expect(heightAt(left, leftStart + 90)).toBeCloseTo((STOREY_HEIGHT * 3) / 4, 1)
  })

  it('has a wedge for each step, each a riser higher than the last, the last level with the floor above', () => {
    const steps = stairSteps(spiral())
    expect(steps).toHaveLength(STAIR_STEPS)
    steps.forEach((step, i) => {
      expect(step.poly).toHaveLength(4)
      expect(step.top).toBeCloseTo((i + 1) * STAIR_RISER, 9)
    })
    expect(steps.at(-1).top).toBeCloseTo(STOREY_HEIGHT, 9)
  })

  it('is outlined as a ring of one edge per step, all on the circle', () => {
    const outline = stairOutline(spiral())
    expect(outline).toHaveLength(STAIR_STEPS)
    outline.forEach((p) => expect(Math.hypot(p.x - R, p.y - R)).toBeCloseTo(R, 9))
  })

  it('opens as many steps as a person needs to step on and off by: more on a smaller stair', () => {
    expect(spiralOpening(stairParts(spiral())[0])).toBe(2) // 1 m of tread: each step\'s outer edge is 0.4 m
    expect(spiralOpening(stairParts(spiral({ width: 0.6 }))[0])).toBe(3)
    expect(spiralOpening(stairParts(spiral({ width: 3 }))[0])).toBe(1)
  })

  it('is stepped on over the outer edges of the first steps and off over the last ones\', with everything else fenced', () => {
    const flights = stairFlights(room({ x: 0, y: 0 }), spiral())
    const { foot, head, sides } = stairEdges(flights)
    const [part] = flights
    const outer = (i) => ({ x: part.cx + part.r1 * Math.cos(part.start + i * (Math.PI / 9)), y: part.cy + part.r1 * Math.sin(part.start + i * (Math.PI / 9)) })
    expect(foot).toHaveLength(2)
    expect(foot[0].ax).toBeCloseTo(outer(0).x, 9)
    expect(foot[1].bx).toBeCloseTo(outer(2).x, 9)
    expect(head).toHaveLength(2)
    expect(head[0].ax).toBeCloseTo(outer(16).x, 9)
    expect(head[1].bx).toBeCloseTo(outer(18).x, 9)
    expect(sides).toHaveLength(14 + STAIR_STEPS + 1) // the other outer edges, the column, and the seam between the last step and the first
  })

  it('has a rail along most of the outer edge, climbing with it, and a post in the middle', () => {
    const rails = stairRails(spiral())
    expect(rails).toHaveLength(STAIR_STEPS - 4) // all but the two steps either end that you step on and off by
    rails.forEach((r, i) => {
      expect(r.by).toBeGreaterThan(r.ay) // each bar climbs
      if (i > 0) expect(r.ay).toBeCloseTo(rails[i - 1].by, 9) // and meets the next
    })
    expect(stairColumn(spiral())).toMatchObject({ x: R, y: R, radius: SPIRAL_CORE, height: STOREY_HEIGHT })
    expect(stairColumn(stair())).toBe(null)
  })

  it('draws the way up as an arc round the middle of the steps, and a line for each step', () => {
    const path = stairPath(spiral())
    expect(path.length).toBeGreaterThan(10)
    path.forEach((p) => expect(Math.hypot(p.x - R, p.y - R)).toBeCloseTo((SPIRAL_CORE + R) / 2, 9))
    expect(stairTreadLines(spiral())).toHaveLength(STAIR_STEPS - 1)
  })

  it('opens the floor above and the ceiling below as the ring', () => {
    const lower = room({ id: 1, x: 0, y: 0, width: 10, height: 10, stairs: [spiral({ x: 3, y: 3 })] })
    const above = room({ id: 2, level: 1, x: 0, y: 0, width: 10, height: 10 })
    const [opening] = stairwellOutlines([lower, above], above)
    expect(opening).toHaveLength(STAIR_STEPS)
    const centre = opening.reduce((c, p) => ({ x: c.x + p.x / STAIR_STEPS, y: c.y + p.y / STAIR_STEPS }), { x: 0, y: 0 })
    expect(centre.x).toBeCloseTo(3 + R, 6)
    expect(centre.y).toBeCloseTo(3 + R, 6)
    const [ceiling] = ceilingOutlines(lower)
    expect(ceiling).toHaveLength(STAIR_STEPS)
    expect(Math.min(...ceiling.map((p) => p.x))).toBeGreaterThan(3 - 1e-9)
  })

  it('has a width limit of its own, whatever the room', () => {
    const small = room({ width: 3, height: 3 })
    expect(clampStair(small, spiral({ width: 3 })).width).toBe(3) // a circle bigger than the room, which then stands out past its walls
    expect(clampStair(small, spiral({ width: 9 })).width).toBe(MAX_STAIR_WIDTH)
  })

  it('is chosen and left again without a length it never had', () => {
    expect(reshapeStair(stair({ length: 4.5 }), 'spiral-right')).toEqual({ turn: 'spiral-right' })
    expect(reshapeStair(stair({ length: 4.5, turn: 'spiral-right' }), null).length).toBeCloseTo(4.5, 9)
    expect(reshapeStair(stair({ length: 4.5, turn: 'spiral-right' }), 'left').length).toBeGreaterThanOrEqual(1.5)
  })
})

describe('stairs in a turned room', () => {
  const turnedRoom = (extra = {}) => room({ id: 1, x: 0, y: 0, width: 6, height: 8, rotation: 30, stairs: [stair({ x: 1, y: 1, width: 1, length: 4, direction: 'n' })], ...extra }) // frame: stair x 1-2, y 1-5, foot at y = 5
  const near = (a, b) => {
    expect(a.x).toBeCloseTo(b.x, 6)
    expect(a.y).toBeCloseTo(b.y, 6)
  }

  it('is worked out in the room\'s own frame, with a way into the house and back', () => {
    const [entry] = allStairs([turnedRoom()])
    expect(entry.flights[0]).toMatchObject({ x0: 1, y0: 1, x1: 2, y1: 5 }) // as if the room were not turned
    const there = entry.turn(1.5, 3)
    near(there, roomPointToHouse(turnedRoom(), 1.5, 3)) // the same turn the 3D view and the plan use
    near(entry.unturn(there.x, there.y), { x: 1.5, y: 3 })
  })

  it('has no turn to make for a room that is not turned', () => {
    const [entry] = allStairs([turnedRoom({ rotation: 0 })])
    expect(entry.turn).toBe(null)
    expect(entry.unturn).toBe(null)
  })

  it('has a footprint in the house that holds all four corners of the turned stair', () => {
    const [entry] = allStairs([turnedRoom()])
    const corners = [[1, 1], [2, 1], [2, 5], [1, 5]].map(([x, y]) => entry.turn(x, y))
    corners.forEach((c) => {
      expect(c.x).toBeGreaterThanOrEqual(entry.rect.x0 - 1e-9)
      expect(c.x).toBeLessThanOrEqual(entry.rect.x1 + 1e-9)
      expect(c.y).toBeGreaterThanOrEqual(entry.rect.y0 - 1e-9)
      expect(c.y).toBeLessThanOrEqual(entry.rect.y1 + 1e-9)
    })
  })

  it('cuts the opening in the floor above as the stair really lies, turned', () => {
    const lower = turnedRoom()
    const above = room({ id: 2, level: 1, x: 0, y: 0, width: 10, height: 10 })
    const [outline] = stairwellOutlines([lower, above], above)
    expect(outline).toHaveLength(4)
    const [entry] = allStairs([lower])
    const expected = [[1, 1], [2, 1], [2, 5], [1, 5]].map(([x, y]) => entry.turn(x, y))
    expected.forEach((corner) => expect(outline.some((p) => Math.abs(p.x - corner.x) < 1e-6 && Math.abs(p.y - corner.y) < 1e-6)).toBe(true))
  })

  it('cuts nothing different when the room above is turned the same way: the opening is the stair\'s own rectangle there', () => {
    const lower = turnedRoom()
    const above = room({ id: 2, level: 1, x: 0, y: 0, width: 6, height: 8, rotation: 30 })
    const [outline] = stairwellOutlines([lower, above], above)
    expect(flat(outline.map((p) => ({ x: Math.round(p.x * 1e6) / 1e6, y: Math.round(p.y * 1e6) / 1e6 })))).toBe('1,1 2,1 2,5 1,5') // in the upper room's own frame, which is the lower room's
  })

  it('cuts the opening to the room above, and drops it when that room is elsewhere', () => {
    const lower = turnedRoom()
    expect(stairwellOutlines([lower, room({ id: 2, level: 1, x: 40, y: 40, width: 3, height: 3 })], room({ id: 2, level: 1, x: 40, y: 40, width: 3, height: 3 }))).toEqual([])
    const small = room({ id: 3, level: 1, x: 0, y: 0, width: 3, height: 3 }) // an unturned room that takes only a corner of the stair's opening
    const outlines = stairwellOutlines([lower, small], small)
    expect(outlines.length).toBeGreaterThan(0)
    outlines.forEach((outline) => outline.forEach((p) => expect(p.x >= -1e-6 && p.x <= 3 + 1e-6 && p.y >= -1e-6 && p.y <= 3 + 1e-6).toBe(true))) // all inside the room
    const area = outlines.reduce((sum, o) => sum + Math.abs(o.reduce((t, p, i) => t + p.x * o[(i + 1) % o.length].y - o[(i + 1) % o.length].x * p.y, 0)) / 2, 0)
    expect(area).toBeGreaterThan(0)
    expect(area).toBeLessThan(4) // less than the whole 1 x 4 m opening
  })

  it('is the same ramp up as in an unturned room, wherever the turn takes it', () => {
    const [entry] = allStairs([turnedRoom()])
    const at = (x, y) => {
      const p = entry.turn(x, y)
      const back = entry.unturn(p.x, p.y)
      return stairRampHeight(turnedRoom(), stair({ x: 1, y: 1, width: 1, length: 4 }), back.x, back.y)
    }
    expect(at(1.5, 5)).toBeCloseTo(0, 6)
    expect(at(1.5, 3)).toBeCloseTo(STOREY_HEIGHT / 2, 6)
    expect(at(1.5, 1.001)).toBeCloseTo(STOREY_HEIGHT, 2)
  })

  it('is converted from the house frame and back by roomPointFromHouse', () => {
    const r = turnedRoom()
    const house = roomPointToHouse(r, 2.5, 6)
    near(roomPointFromHouse(r, house.x, house.y), { x: 2.5, y: 6 })
  })
})

describe('stairEdges', () => {
  const flightsOf = (direction) => stairFlights(room(), stair({ direction })) // x 3-4, y 2-6 going north

  it('names the head, foot and sides of a stair rising north', () => {
    const { head, foot, sides } = stairEdges(flightsOf('n'))
    expect(head).toMatchObject({ az: 2, bz: 2 }) // the north edge
    expect(foot).toMatchObject({ az: 6, bz: 6 }) // the south edge
    expect(sides.map((s) => s.ax).sort()).toEqual([3, 4]) // west and east
  })

  it('swaps head and foot for the opposite direction, and sides for east-west', () => {
    expect(stairEdges(flightsOf('s')).head).toMatchObject({ az: 6 })
    const east = stairEdges(stairFlights(room(), stair({ direction: 'e' }))) // footprint x 3-7, y 2-3
    expect(east.head).toMatchObject({ ax: 7, bx: 7 })
    expect(east.foot).toMatchObject({ ax: 3, bx: 3 })
    expect(east.sides.map((s) => s.az).sort()).toEqual([2, 3]) // north and south
  })

  it('fences an L-shaped stair all the way round, except at its foot and its head', () => {
    const flights = stairFlights(room({ x: 0, y: 0 }), stair({ width: 1, length: 2.4, direction: 'n', turn: 'left', x: 0, y: 0 }))
    const { head, foot, sides } = stairEdges(flights)
    expect(foot).toMatchObject({ ax: 2.4, bx: 3.4, az: 3.4, bz: 3.4 }) // the south end of the first flight
    expect(head).toMatchObject({ ax: 0, bx: 0, az: 0, bz: 1 }) // the west end of the second flight
    expect(sides).toHaveLength(4) // 6 corners = 6 edges, less the foot and the head
    const length = sides.reduce((sum, s) => sum + Math.hypot(s.bx - s.ax, s.bz - s.az), 0)
    expect(length).toBeCloseTo(3.4 + 3.4 + 2.4 + 2.4, 6) // the L's perimeter, less its two 1 m ends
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

  it('lets the stair stand outside its room, or in the next one', () => {
    expect(clampStair(r, stair({ x: -3, y: 2 }))).toMatchObject({ x: -3, y: 2 }) // out past the left wall
    expect(clampStair(r, stair({ x: 6, y: 9 }))).toMatchObject({ x: 6, y: 9 }) // against the right wall and below the room
    expect(clampStair(r, stair({ x: 14, y: 1 }))).toMatchObject({ x: 14, y: 1 }) // in a room along from this one
  })

  it('still stops a stair being put absurdly far away', () => {
    const farRight = clampStair(r, stair({ x: 5000, y: 5000 }))
    expect(farRight.x).toBe(6 + STAIR_REACH)
    expect(farRight.y).toBe(8 + STAIR_REACH)
    const farLeft = clampStair(r, stair({ x: -5000, y: -5000 })) // footprint 1 x 4
    expect(farLeft.x).toBe(-1 - STAIR_REACH)
    expect(farLeft.y).toBe(-4 - STAIR_REACH)
  })

  it('does not move a stair back when turning it makes it stick out', () => {
    const turned = clampStair(r, stair({ x: 5, y: 7.5, direction: 'e' })) // now 4 wide x 1 deep: past the right wall and the floor
    expect(turned).toMatchObject({ x: 5, y: 7.5, direction: 'e' })
  })

  it('keeps a valid turn, and drops one it does not know', () => {
    expect(clampStair(r, stair({ turn: 'left', length: 2.4, x: 0, y: 0 })).turn).toBe('left')
    expect('turn' in clampStair(r, stair({ turn: 'sideways' }))).toBe(false)
    expect('turn' in clampStair(r, stair({ turn: null }))).toBe(false)
  })

  it('holds each flight of an L-shaped stair to a sensible length, in a room of any size', () => {
    const narrow = room({ width: 4, height: 8 })
    expect(clampStair(narrow, stair({ turn: 'left', length: 5, x: 0, y: 0 })).length).toBe(5)
    const big = room({ width: 20, height: 20 })
    expect(clampStair(big, stair({ turn: 'left', length: 9, x: 0, y: 0 })).length).toBe(MAX_TURNED_LENGTH)
  })
})

describe('placeStair', () => {
  const r = room() // 6 wide, 8 deep
  const s = stair() // 1 wide, 4 long, climbing north: a 1 x 4 footprint

  it('rounds a stair put down in the open to 5 cm', () => {
    expect(placeStair(r, s, 2.512, 1.987)).toEqual({ x: 2.5, y: 2 })
  })

  it('settles flush against the wall it is brought up to, inside the room', () => {
    expect(placeStair(r, s, 0.12, 1.3)).toEqual({ x: 0, y: 1.3 }) // against the left wall
    expect(placeStair(r, s, 4.9, 0.1)).toEqual({ x: 5, y: 0 }) // right wall (its right edge on the wall) and the top wall
    expect(placeStair(r, s, 1, 3.85)).toEqual({ x: 1, y: 4 }) // its foot on the bottom wall
  })

  it('settles against the outside of the wall too: that is how a stair is put against the house', () => {
    expect(placeStair(r, s, 5.9, 2)).toEqual({ x: 6, y: 2 }) // its left edge on the right wall, standing outside it
    expect(placeStair(r, s, -1.1, 2)).toEqual({ x: -1, y: 2 }) // its right edge on the left wall, outside it
    expect(placeStair(r, s, 2, 8.1)).toEqual({ x: 2, y: 8 }) // below the room, its top edge on the bottom wall
    expect(placeStair(r, s, 2, -4.15)).toEqual({ x: 2, y: -4 }) // above the room, its foot on the top wall
  })

  it('takes the nearest wall, and leaves a stair that is not near one', () => {
    expect(placeStair(r, s, 0.4, 3)).toEqual({ x: 0.4, y: 3 }) // 0.4 m from the wall: further than the snap distance
    expect(placeStair(r, stair({ width: 0.3 }), 5.65, 3).x).toBe(5.7) // between the inside and outside right wall: the inside one is nearer
  })

  it('uses the stair\'s turned footprint', () => {
    const east = stair({ direction: 'e' }) // 4 wide, 1 deep
    expect(placeStair(r, east, 1.95, 7.1)).toEqual({ x: 2, y: 7 }) // flush against the bottom wall (its bottom edge on it)
    expect(placeStair(r, east, 2.5, 8.05)).toEqual({ x: 2.5, y: 8 }) // (and the foot-to-wall snap applies on its own axis)
  })
})

describe('settling against the other rooms\' walls', () => {
  // this room spans house x 2-8, y 1-9; the one beside it spans x 8-14 (its far wall is at 14), and one on the floor above spans x 8-20
  const mine = room()
  const beside = room({ id: 2, x: 8, y: 1, width: 6, height: 8 })
  const upstairs = room({ id: 3, level: 1, x: 8, y: 1, width: 12, height: 8 })
  const turned = room({ id: 4, x: 20, y: 1, width: 6, height: 8, rotation: 30 })
  const s = stair() // 1 x 4

  it('lists the walls of the rooms on the same floor, in the room\'s own frame, and not those of another floor or a turned room', () => {
    expect(snapBoxes(mine, [mine, beside, upstairs, turned])).toEqual([
      { x0: 0, y0: 0, x1: 6, y1: 8 },
      { x0: 6, y0: 0, x1: 12, y1: 8 },
    ])
  })

  it('uses only its own walls for a stair in a turned room', () => {
    expect(snapBoxes(turned, [mine, turned])).toEqual([{ x0: 0, y0: 0, x1: 6, y1: 8 }])
  })

  it('settles a stair against the far wall of the next room along: the outside of the house', () => {
    const boxes = snapBoxes(mine, [mine, beside])
    expect(placeStair(mine, s, 12.1, 2, { boxes })).toEqual({ x: 12, y: 2 }) // its left edge on the next room's far wall
    expect(placeStair(mine, s, 12.1, 2)).toEqual({ x: 12.1, y: 2 }) // (with only its own room's walls there is nothing to settle against)
  })
})

describe('stairsReachOutside', () => {
  it('is false for stairs that are inside their room, true once one stands even partly outside', () => {
    expect(stairsReachOutside(room({ stairs: [stair({ x: 1, y: 1 })] }))).toBe(false)
    expect(stairsReachOutside(room({ stairs: [stair({ x: 5, y: 0 })] }))).toBe(false) // flush against the right wall, inside
    expect(stairsReachOutside(room({ stairs: [stair({ x: 5.5, y: 1 })] }))).toBe(true)
    expect(stairsReachOutside(room({ stairs: [stair({ x: 1, y: -0.5 })] }))).toBe(true)
    expect(stairsReachOutside(room({ stairs: [stair({ x: 6, y: 1 })] }))).toBe(true)
    expect(stairsReachOutside(room())).toBe(false)
  })
})

describe('turning a stair', () => {
  it('halves the run for each flight when a straight stair turns, and doubles it going back', () => {
    const patch = reshapeStair(stair({ length: 4.5 }), 'left')
    expect(patch).toEqual({ turn: 'left', length: 2.25 })
    const back = reshapeStair(stair({ length: 2.25, turn: 'left' }), null)
    expect(back).toEqual({ turn: null, length: 4.5 })
  })

  it('keeps the length when only the side changes', () => {
    expect(reshapeStair(stair({ length: 2.4, turn: 'left' }), 'right')).toEqual({ turn: 'right', length: 2.4 })
    expect(reshapeStair(stair(), null)).toEqual({})
  })

  it('keeps the flights to the limits of the stair itself, in any room', () => {
    expect(reshapeStair(stair({ length: 9 }), 'right').length).toBeCloseTo(4.5, 9)
    expect(reshapeStair(stair({ length: 20 }), 'right').length).toBe(MAX_TURNED_LENGTH)
    expect(reshapeStair(stair({ length: 4, turn: 'left' }), null).length).toBe(8)
    expect(reshapeStair(stair({ length: 5, turn: 'left' }), null).length).toBe(MAX_STAIR_LENGTH)
  })
})

describe('openings for an L-shaped stair', () => {
  const lower = room({ id: 1, x: 0, y: 0, width: 12, height: 12, stairs: [stair({ x: 2, y: 3, width: 1, length: 2.4, direction: 'n', turn: 'left' })] }) // footprint x 2-5.4, y 3-6.4
  const above = (extra = {}) => room({ id: 2, level: 1, x: 0, y: 0, width: 12, height: 12, ...extra })

  it('cuts an L in the floor above', () => {
    expect(stairwellOutlines([lower, above()], above()).map(flat)).toEqual(['2,3 5.4,3 5.4,6.4 4.4,6.4 4.4,4 2,4'])
  })

  it('cuts only the part that the room above has floor over', () => {
    const partial = above({ x: 3, width: 9 }) // starts 3 m in: loses the west end of the second flight
    expect(stairwellOutlines([lower, partial], partial).map(flat)).toEqual(['0,3 2.4,3 2.4,6.4 1.4,6.4 1.4,4 0,4'])
  })

  it('cuts the same L in the ceiling of the room the stair starts in', () => {
    expect(ceilingOutlines(lower).map(flat)).toEqual(['2,3 5.4,3 5.4,6.4 4.4,6.4 4.4,4 2,4'])
    expect(ceilingOutlines(room())).toEqual([])
  })

  it('keeps a ceiling opening off the notch of an L-shaped room', () => {
    const notched = { ...lower, shape: 'L', notchWidth: 6, notchHeight: 3.5 } // notch x 6-12, y 0-3.5, clear of the stair
    expect(ceilingOutlines(notched).map(flat)).toEqual(['2,3 5.4,3 5.4,6.4 4.4,6.4 4.4,4 2,4'])
  })
})

describe('stairs standing outside the house', () => {
  // a 6 x 8 room at (2, 1); a 1 x 4 stair beside it, climbing north
  const outside = (extra = {}) => stair({ x: 7, y: 1, ...extra }) // 1 m out from the right wall: house x 9-10, y 2-6
  const floorAbove = (extra = {}) => room({ id: 2, level: 1, ...extra })

  it('is described in the house like any other: where it stands outside, and its way up', () => {
    const lower = room({ stairs: [outside()] })
    const [only] = allStairs([lower])
    expect(only.rect).toMatchObject({ x0: 9, x1: 10, y0: 2, y1: 6 })
    expect(heightOnFlights(only.flights, 9.5, 5.99)).toBeCloseTo(0, 1) // the foot, on the ground outside
    expect(heightOnFlights(only.flights, 9.5, 2.01)).toBeCloseTo(STOREY_HEIGHT, 1) // the head, level with the floor above
  })

  it('makes no opening in a floor above that does not reach as far out', () => {
    const lower = room({ stairs: [outside()] })
    expect(stairwellOutlines([lower, floorAbove()], floorAbove())).toEqual([])
  })

  it('makes an opening where the floor above does cover it, so a stair can come up inside a bigger room above', () => {
    const lower = room({ stairs: [outside()] })
    const wide = floorAbove({ width: 9 }) // reaches x 11
    expect(stairwellOutlines([lower, wide], wide).map(flat)).toEqual(['7,1 8,1 8,5 7,5'])
  })

  it('cuts only the part of a stair that is over the floor above when it stands half out', () => {
    const lower = room({ stairs: [stair({ x: 5.5, y: 1 })] }) // house x 7.5-8.5, the room ends at 8
    expect(stairwellOutlines([lower, floorAbove()], floorAbove()).map(flat)).toEqual(['5.5,1 6,1 6,5 5.5,5'])
  })

  it('leaves no hole in the ceiling of the room it belongs to when it stands outside it', () => {
    expect(ceilingOutlines(room({ stairs: [outside()] }))).toEqual([])
    expect(ceilingOutlines(room({ stairs: [stair({ x: 5.5, y: 1 })] })).map(flat)).toEqual(['5.5,1 6,1 6,5 5.5,5']) // half out: the half in
  })

  it('does the same for a spiral outside the room', () => {
    const spiral = stair({ x: 7, y: 1, turn: 'spiral-right' })
    expect(ceilingOutlines(room({ stairs: [spiral] }))).toEqual([])
    const lower = room({ stairs: [spiral] })
    expect(stairwellOutlines([lower, floorAbove()], floorAbove())).toEqual([])
  })

  it('stays where it is put in a turned room, which carries it round with it', () => {
    const turned = room({ rotation: 90, stairs: [outside()] })
    const [only] = allStairs([turned])
    expect(only.turn).toBeTypeOf('function')
    const centre = only.turn(9.5, 4) // the middle of the stair, carried into the house
    expect(centre.x).toBeCloseTo(5 - (4 - 5), 6) // turned a quarter about the room's middle (5, 5): x = 5 - (y - 5)
    expect(centre.y).toBeCloseTo(5 + (9.5 - 5), 6)
  })
})
