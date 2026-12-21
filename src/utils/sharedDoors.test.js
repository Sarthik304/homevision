import { describe, expect, it } from 'vitest'
import { doorAxis, findFlushWalls } from './sharedDoors'

// the neighbour whose wall lies along most of this one, or null
const findFlushWall = (rooms, mine, key) => findFlushWalls(rooms, mine, key)[0] ?? null

const walls = { top: true, right: true, bottom: true, left: true }
const room = (id, x, y, width, height, extra = {}) => ({ id, name: `r${id}`, x, y, width, height, shape: 'rect', rotation: 0, walls, doors: [], windows: [], interiorWalls: [], furniture: [], ...extra })
const quad = (id, x, y, width, height, corners, extra = {}) => room(id, x, y, width, height, { shape: 'quad', corners, ...extra })
const square = (w, h) => ({ tl: { x: 0, y: 0 }, tr: { x: w, y: 0 }, br: { x: w, y: h }, bl: { x: 0, y: h } })

describe('doorAxis', () => {
  it('runs left to right along the top and bottom of a plain room, and top to bottom down its sides', () => {
    const r = room(1, 3, 2, 8, 5)
    const rooms = [r]
    const top = doorAxis(r, rooms, 'top')
    expect(top.start.x).toBeCloseTo(3, 9)
    expect(top.start.y).toBeCloseTo(2, 9)
    expect(top.u.x).toBeCloseTo(1, 9)
    expect(top.length).toBeCloseTo(8, 9)
    const bottom = doorAxis(r, rooms, 'bottom')
    expect(bottom.start.y).toBeCloseTo(7, 9)
    expect(bottom.u.x).toBeCloseTo(1, 9)
    const right = doorAxis(r, rooms, 'right')
    expect(right.start.x).toBeCloseTo(11, 9)
    expect(right.start.y).toBeCloseTo(2, 9)
    expect(right.u.y).toBeCloseTo(1, 9)
    expect(right.length).toBeCloseTo(5, 9)
    expect(doorAxis(r, rooms, 'left').u.y).toBeCloseTo(1, 9)
  })

  it('runs a four-sided room\'s walls round the outline, from one corner to the next', () => {
    const q = quad(1, 0, 0, 10, 8, { tl: { x: 1, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 9, y: 8 }, bl: { x: 0, y: 8 } })
    const bottom = doorAxis(q, [q], 'bottom') // br to bl
    expect(bottom.start.x).toBeCloseTo(9, 6)
    expect(bottom.start.y).toBeCloseTo(8 - 0.115, 6) // measured along the wall's centre line, half a wall thickness inside the outline
    expect(bottom.u.x).toBeLessThan(-0.99)
    expect(bottom.length).toBeCloseTo(Math.hypot(9, 0), 6)
  })

  it('follows a rotated room', () => {
    const r = room(1, 0, 0, 4, 2, { rotation: 90 }) // its middle is (2, 1); the top wall now runs down the right-hand side
    const top = doorAxis(r, [r], 'top')
    expect(top.start.x).toBeCloseTo(3 - 0.115, 6) // (the wall's centre line is half a wall thickness inside the outline)
    expect(top.start.y).toBeCloseTo(-1, 6)
    expect(top.u.y).toBeCloseTo(1, 6)
  })

  it('has nothing for a wall the room does not have', () => {
    const r = room(1, 0, 0, 4, 4)
    expect(doorAxis(r, [r], 'notchV')).toBeNull()
  })
})

describe('findFlushWall', () => {
  it('finds the plain room against a four-sided room\'s wall, and carries offsets across and back', () => {
    const plain = room(1, 0, 0, 6, 6)
    const q = quad(2, 6, 0, 5, 6, square(5, 6))
    const found = findFlushWall([plain, q], q, 'left')
    expect(found.room.id).toBe(1)
    expect(found.wallKey).toBe('right')
    // the quad's left wall runs bottom to top (bl to tl); the plain room's right wall runs top to bottom
    expect(found.toThem(0.25)).toBeCloseTo(0.75, 9)
    expect(found.fromThem(found.toThem(0.3))).toBeCloseTo(0.3, 9)
  })

  it('agrees with the rectangle formulas for two plain rooms side by side with different sizes', () => {
    const a = room(1, 0, 0, 6, 8)
    const b = room(2, 6, 2, 5, 4) // beside the middle of a's right wall, y 2-6
    const found = findFlushWall([a, b], a, 'right')
    expect(found.wallKey).toBe('left')
    ;[0.25, 0.5, 0.6, 0.75].forEach((offset) => {
      const expected = (a.y + offset * a.height - b.y) / b.height // the plain-rectangle rule, see useHouseStore's mirrorOffset
      expect(found.toThem(offset)).toBeCloseTo(Math.min(1, Math.max(0, expected)), 9)
    })
    // and across a top/bottom wall
    const c = room(3, 1, 8, 3, 2) // below a, under x 1-4
    const below = findFlushWall([a, c], a, 'bottom')
    expect(below.wallKey).toBe('top')
    expect(below.toThem(0.5)).toBeCloseTo((a.x + 0.5 * a.width - c.x) / c.width, 9) // x = 3 is 2 m along a 3 m wall
    expect(below.toThem(0.5)).toBeCloseTo(2 / 3, 9)
  })

  it('keeps a door on the wall, clamped to its ends, when the neighbour\'s wall is shorter', () => {
    const a = room(1, 0, 0, 6, 8)
    const b = room(2, 6, 2, 5, 4)
    const found = findFlushWall([a, b], a, 'right')
    expect(found.toThem(0.05)).toBe(0) // y = 0.4, above the neighbour's wall
    expect(found.toThem(0.95)).toBe(1)
  })

  it('works between two turned rooms and between a turned room and a plain one', () => {
    const turned = room(1, 0, 0, 4, 4, { rotation: 90 }) // its bottom wall faces west
    const west = quad(2, -3, 0, 3, 4, square(3, 4)) // its right wall is at x = 0
    const found = findFlushWall([turned, west], turned, 'bottom')
    expect(found.room.id).toBe(2)
    expect(found.wallKey).toBe('right')
    expect(found.toThem(0.5)).toBeCloseTo(0.5, 9)
  })

  it('picks the neighbour along most of the wall when two touch it', () => {
    const a = room(1, 0, 0, 6, 8)
    const small = room(2, 6, 0, 4, 2)
    const big = room(3, 6, 2, 4, 6)
    expect(findFlushWall([a, small, big], a, 'right').room.id).toBe(3)
  })

  it('finds nothing when the neighbour is apart, has no wall there, is on another floor, or only touches at a corner', () => {
    const a = room(1, 0, 0, 6, 6)
    expect(findFlushWall([a, room(2, 7, 0, 4, 6)], a, 'right')).toBeNull()
    expect(findFlushWall([a, room(2, 6, 0, 4, 6, { walls: { ...walls, left: false } })], a, 'right')).toBeNull()
    expect(findFlushWall([a, room(2, 6, 0, 4, 6, { level: 1 })], a, 'right')).toBeNull()
    expect(findFlushWall([a, room(2, 6, 6, 4, 4)], a, 'right')).toBeNull()
    expect(findFlushWall([a], a, 'right')).toBeNull()
  })

  it('finds nothing for a wall that is switched off, or one a room does not have', () => {
    const a = room(1, 0, 0, 6, 6, { walls: { ...walls, right: false } })
    expect(findFlushWall([a, room(2, 6, 0, 4, 6)], a, 'right')).toBeNull()
    expect(findFlushWall([a, room(2, 6, 0, 4, 6)], a, 'sideways')).toBeNull()
  })
})
