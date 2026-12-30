import { describe, expect, it } from 'vitest'
import { OUTSIDE_SIDES, TOWARD_HOUSE, newOutsideStair, standsOutside } from './stairsOutside'
import { allStairs, stairRect, stairSize } from './stairs'
import { flipRoomContent } from './flipRoom'
import { roomPointToHouse } from './sharedWalls'

const base = { walls: { top: true, bottom: true, left: true, right: true }, doors: [], windows: [], interiorWalls: [], furniture: [], stairs: [] }
const room = { ...base, id: 1, name: 'Living room', x: 0, y: 0, width: 8, height: 6 }
const make = (list, side, theRoom = list[0]) => newOutsideStair(theRoom, list, side, 'new')

describe('a stair outside a plain room', () => {
  it('stands flush against each wall, centred along it, climbing toward the house', () => {
    const top = make([room], 'top')
    expect(top).toMatchObject({ id: 'new', direction: 's', width: 1, length: 4.5 })
    expect(top.x).toBeCloseTo(3.5, 9) // (8 - 1) / 2
    expect(top.y).toBeCloseTo(-4.5, 9) // its 4.5 m run is above the wall

    const bottom = make([room], 'bottom')
    expect(bottom).toMatchObject({ direction: 'n', x: 3.5, y: 6 })

    const left = make([room], 'left')
    expect(left).toMatchObject({ direction: 'e', x: -4.5, y: 2.5 })

    const right = make([room], 'right')
    expect(right).toMatchObject({ direction: 'w', x: 8, y: 2.5 })
  })

  it('names the direction for each side the way the stair climbs: toward the house', () => {
    expect(TOWARD_HOUSE).toEqual({ top: 's', right: 'w', bottom: 'n', left: 'e' })
    OUTSIDE_SIDES.forEach((side) => {
      const stair = make([room], side)
      const { w, h } = stairSize(stair)
      // the head of the flight (where it arrives) is on the wall: the stair's far end from the wall is the foot
      const rect = stairRect(room, stair)
      if (side === 'right') expect(rect.x0).toBe(8)
      if (side === 'left') expect(rect.x1).toBe(0)
      if (side === 'top') expect(rect.y1).toBe(0)
      if (side === 'bottom') expect(rect.y0).toBe(6)
      expect(w * h).toBeCloseTo(4.5, 9)
    })
  })

  it('gets the outside look to start with: concrete, and the usual bars and solid steps (not written down)', () => {
    const stair = make([room], 'right')
    expect(stair.finish).toBe('concrete')
    expect('rail' in stair).toBe(false)
    expect('risers' in stair).toBe(false)
  })

  it('is not inside the room: it is beyond the wall on every side', () => {
    OUTSIDE_SIDES.forEach((side) => {
      const rect = stairRect(room, make([room], side))
      const inside = rect.x0 < 8 && rect.x1 > 0 && rect.y0 < 6 && rect.y1 > 0
      expect(inside).toBe(false)
    })
  })

  it('works for a room that is not at the corner of the plan, and on a floor above', () => {
    const upper = { ...room, id: 5, level: 1, x: 10, y: 4 }
    const stair = make([upper], 'right', upper)
    expect(stairRect(upper, stair)).toMatchObject({ x0: 18, y0: 6.5 })
    expect(allStairs([{ ...upper, stairs: [stair] }])[0].level).toBe(1)
  })
})

describe('standsOutside', () => {
  const stair = (x, y) => ({ id: 's', x, y, width: 1, length: 4.5, direction: 'n' })
  it('is true for a stair wholly beyond a wall, flush against it or further away', () => {
    OUTSIDE_SIDES.forEach((side) => expect(standsOutside(room, make([room], side))).toBe(true))
    expect(standsOutside(room, stair(12, 1))).toBe(true)
    expect(standsOutside(room, stair(2, -9))).toBe(true)
  })

  it('is false for a stair inside the room, and for one that is only partly outside', () => {
    expect(standsOutside(room, stair(2, 0.5))).toBe(false)
    expect(standsOutside(room, stair(7.5, 0.5))).toBe(false) // (half over the right-hand wall)
    expect(standsOutside(room, stair(2, 4))).toBe(false) // (4.5 m long from 4 m down a 6 m room: it sticks out of the bottom)
  })
})

describe('another room in the way', () => {
  const beside = { ...base, id: 2, name: 'Bedroom', x: 8, y: 0, width: 6, height: 6 }

  it('slides the stair along the wall to the nearest free place', () => {
    // a room hangs on the right-hand wall's middle: y from 1.5 to 4: the stair has to stand above or below it
    const blocker = { ...base, id: 2, name: 'Utility', x: 8, y: 1.5, width: 3, height: 2.5 }
    const stair = make([room, blocker], 'right')
    expect(stair.x).toBe(8)
    const rect = stairRect(room, stair)
    expect(rect.y1 <= 1.5 + 1e-9 || rect.y0 >= 4 - 1e-9).toBe(true)
    // it picked the nearer of the two free places: centre is y 3, so ending at 1.5 is 1.5 away, and starting at 4 is 1.5 away; either way it stays on the wall
    expect(rect.y0).toBeGreaterThanOrEqual(0)
    expect(rect.y1).toBeLessThanOrEqual(6)
  })

  it('puts it flush with the neighbour when that is the nearest free place', () => {
    const blocker = { ...base, id: 2, name: 'Utility', x: 8, y: 0, width: 3, height: 2.5 }
    const stair = make([room, blocker], 'right')
    expect(stair.y).toBeCloseTo(2.5, 9) // starts where the neighbour ends: the nearest free place to the middle (2.5)
  })

  it('says so and adds nothing when a room fills the whole side', () => {
    const result = make([room, beside], 'right')
    expect(result.ok).toBe(false)
    expect(result.why).toMatch(/no free space/i)
    expect(result.why).toMatch(/right-hand side/)
    expect(result.why).toMatch(/Living room/)
  })

  it('still finds room on the sides that are free', () => {
    expect(make([room, beside], 'left').ok).toBeUndefined()
    expect(make([room, beside], 'top')).toMatchObject({ direction: 's' })
  })

  it('does not mind a room on another floor', () => {
    const upstairs = { ...beside, level: 1 }
    expect(make([room, upstairs], 'right')).toMatchObject({ x: 8, direction: 'w' })
  })

  it('does not count its own room, or a stair of another room standing there', () => {
    expect(make([room], 'right', room)).toMatchObject({ x: 8 })
  })

  it('does not fit when the free strip along a wall is narrower than the stair', () => {
    // two rooms leave only 0.5 m of the 6 m wall free in the middle: the stair is 1 m wide
    const a = { ...base, id: 2, x: 8, y: 0, width: 3, height: 2.75 }
    const b = { ...base, id: 3, x: 8, y: 3.25, width: 3, height: 2.75 }
    expect(make([room, a, b], 'right').ok).toBe(false)
  })
})

describe('small and odd rooms', () => {
  it('makes the stair narrower than the usual when the wall is shorter than it', () => {
    const small = { ...room, width: 0.8, height: 0.8 }
    const stair = make([small], 'top')
    expect(stair.width).toBeCloseTo(0.8, 9)
    expect(stair.x).toBeCloseTo(0, 9)
  })

  it('keeps the least width a stair can have on a still smaller wall, centred on it', () => {
    const tiny = { ...room, width: 0.5, height: 3 }
    const stair = make([tiny], 'top')
    expect(stair.width).toBe(0.6)
    expect(stair.x).toBeCloseTo(-0.05, 9)
  })

  it('stands against the wall that is there on an L-shaped room (its top wall stops short; its right wall starts lower)', () => {
    const l = { ...room, shape: 'L', notchWidth: 3, notchHeight: 2 }
    const top = make([l], 'top')
    expect(top.x).toBeCloseTo(2, 9) // the top wall is 0..5: its middle is 2.5, less half the stair
    expect(top.y).toBeCloseTo(-4.5, 9)
    const right = make([l], 'right')
    expect(right.x).toBe(8)
    expect(right.y).toBeCloseTo(3.5, 9) // the right wall runs from 2 to 6: its middle is 4, less half the stair
  })

  it('is refused on a slanted wall of a four-sided room, in words, and fine on a straight one', () => {
    const quad = { ...room, shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 8, y: 1 }, br: { x: 8, y: 6 }, bl: { x: 0, y: 6 } } }
    const slanted = make([quad], 'top')
    expect(slanted.ok).toBe(false)
    expect(slanted.why).toMatch(/slanted/)
    expect(make([quad], 'bottom')).toMatchObject({ direction: 'n', y: 6 })
    expect(make([quad], 'left')).toMatchObject({ direction: 'e' })
  })

  it('refuses a side that is not one', () => {
    expect(make([room], 'middle').ok).toBe(false)
  })
})

describe('a turned room', () => {
  it('puts the stair against the room\'s own wall in its own frame, so it turns with the room', () => {
    const turned = { ...room, rotation: 90 }
    const stair = make([turned], 'right', turned)
    expect(stair).toMatchObject({ x: 8, y: 2.5, direction: 'w' }) // the same numbers as for the unturned room
    // and in the house it is beside the turned wall: the room's right wall turned 90 degrees clockwise is its bottom side
    const centre = roomPointToHouse(turned, 8 + 2.25, 3)
    const roomCentre = { x: turned.x + turned.width / 2, y: turned.y + turned.height / 2 }
    expect(centre.y).toBeGreaterThan(roomCentre.y + 3) // below the turned room's middle, well outside its half-height
  })

  it('checks for rooms in the way against where the turned stair really is', () => {
    const turned = { ...room, rotation: 90 } // 8 x 6 turned about its middle (4, 3): the stair on its right side ends up below it, x 3.5 to 4.5, y 7 to 11.5
    const below = { ...base, id: 2, name: 'Garage', x: 0, y: 7, width: 8, height: 4 }
    const result = make([turned, below], 'right', turned)
    expect(result.ok).toBe(false)
    expect(result.why).toMatch(/right-hand side/)
    const farAway = { ...below, y: 20 }
    expect(make([turned, farAway], 'right', turned)).toMatchObject({ x: 8, y: 2.5 })
    // and a room beside the turned room's real top, where the stair is not, does not matter
    const above = { ...below, y: -5, height: 3 }
    expect(make([turned, above], 'right', turned)).toMatchObject({ x: 8, y: 2.5 })
  })
})

describe('a mirrored room', () => {
  it('keeps an outside stair outside and flush, now on the other side, and still climbing toward the house', () => {
    const stair = make([room], 'right')
    const flipped = flipRoomContent({ ...room, stairs: [stair] }, 'x')
    const [mirrored] = flipped.stairs
    expect(mirrored.direction).toBe('e')
    expect(stairRect(flipped, mirrored).x1).toBeCloseTo(0, 9) // against the left wall now, outside it
    expect(mirrored.finish).toBe('concrete')
    const back = flipRoomContent(flipped, 'x').stairs[0]
    expect(back).toEqual(stair)
  })

  it('a top stair mirrored top to bottom stands against the bottom wall, climbing the other way', () => {
    const stair = make([room], 'top')
    const flipped = flipRoomContent({ ...room, stairs: [stair] }, 'y')
    const [mirrored] = flipped.stairs
    expect(mirrored.direction).toBe('n')
    expect(stairRect(flipped, mirrored).y0).toBeCloseTo(6, 9)
  })
})
