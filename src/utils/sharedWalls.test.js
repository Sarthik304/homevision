import { describe, expect, it } from 'vitest'
import { roomPointToHouse, roomVectorToHouse, roomWallEdges, sharedStretches } from './sharedWalls'

const room = (id, x, y, width, height, extra = {}) => ({ id, name: `r${id}`, x, y, width, height, shape: 'rect', rotation: 0, walls: { top: true, right: true, bottom: true, left: true }, ...extra })
const quad = (id, x, y, width, height, corners, extra = {}) => room(id, x, y, width, height, { shape: 'quad', corners, ...extra })
const close = (point, x, y) => {
  expect(point.x).toBeCloseTo(x, 9)
  expect(point.y).toBeCloseTo(y, 9)
}

describe('roomPointToHouse', () => {
  it('is the room position plus the point, when the room is not turned', () => {
    close(roomPointToHouse(room(1, 5, 2, 4, 3), 1, 2), 6, 4)
  })

  it('turns about the middle of the room, clockwise on the plan', () => {
    const turned = room(1, 0, 0, 4, 2, { rotation: 90 }) // its middle is (2, 1)
    close(roomPointToHouse(turned, 4, 0), 3, 3) // the top-right corner swings round to the bottom right
    close(roomPointToHouse(turned, 2, 1), 2, 1) // the middle stays put
  })

  it('turns a direction the same way', () => {
    close(roomVectorToHouse(room(1, 0, 0, 4, 2, { rotation: 90 }), 1, 0), 0, 1) // east becomes south
    close(roomVectorToHouse(room(1, 0, 0, 4, 2), 1, 0), 1, 0)
  })
})

describe('roomWallEdges', () => {
  it('lists the four walls of a rectangle clockwise from the top, each with the way into the room', () => {
    const edges = roomWallEdges(room(1, 0, 0, 6, 4))
    expect(edges.map((e) => e.key)).toEqual(['top', 'right', 'bottom', 'left'])
    const normals = Object.fromEntries(edges.map((e) => [e.key, [Math.round(e.normal.x) + 0, Math.round(e.normal.y) + 0]]))
    expect(normals).toEqual({ top: [0, 1], right: [-1, 0], bottom: [0, -1], left: [1, 0] })
  })

  it('follows a four-sided room\'s own corners, and a rotated room\'s turn', () => {
    const q = quad(1, 10, 0, 5, 5, { tl: { x: 1, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 5, y: 5 }, bl: { x: 0, y: 5 } })
    const left = roomWallEdges(q).find((e) => e.key === 'left')
    close(left.a, 10, 5)
    close(left.b, 11, 0)
    const turned = roomWallEdges(room(2, 0, 0, 4, 2, { rotation: 90 }))
    close(turned.find((e) => e.key === 'top').a, 3, -1) // the top wall now runs down the right-hand side
  })

  it('says which walls are switched on', () => {
    const edges = roomWallEdges(room(1, 0, 0, 6, 4, { walls: { top: true, right: false, bottom: true, left: true } }))
    expect(edges.map((e) => e.enabled)).toEqual([true, false, true, true])
  })

  it('has all six walls of an L-shaped room', () => {
    expect(roomWallEdges(room(1, 0, 0, 8, 6, { shape: 'L', notchWidth: 3, notchHeight: 2, walls: { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true } })).map((e) => e.key)).toEqual(['top', 'notchV', 'notchH', 'right', 'bottom', 'left'])
  })
})

describe('sharedStretches', () => {
  // the line of the left-hand wall of a room whose left edge is x = 6, running from y = 6 up to y = 0, with the room to its east
  const line = { a: { x: 6, y: 6 }, b: { x: 6, y: 0 }, inward: { x: 1, y: 0 } }
  const me = quad(2, 6, 0, 5, 6, { tl: { x: 0, y: 0 }, tr: { x: 5, y: 1 }, br: { x: 4, y: 6 }, bl: { x: 0, y: 6 } })

  it('finds a wall the whole way along beside a plain room', () => {
    const stretches = sharedStretches(me, [room(1, 0, 0, 6, 6), me], line)
    expect(stretches).toHaveLength(1)
    expect(stretches[0]).toMatchObject({ planned: true })
    expect(stretches[0].s0).toBeCloseTo(0, 9)
    expect(stretches[0].s1).toBeCloseTo(6, 9)
  })

  it('finds only the stretch that overlaps, measured from the wall\'s own start', () => {
    // the neighbour spans y 0-4: from the line's start at y = 6, that is s = 2 to 6
    const [stretch] = sharedStretches(me, [room(1, 0, 0, 6, 4), me], line)
    expect(stretch.s0).toBeCloseTo(2, 9)
    expect(stretch.s1).toBeCloseTo(6, 9)
  })

  it('says the neighbour is built like this one when it is turned, even a square that looks just like a plain room', () => {
    const turned = room(1, 0, 0, 6, 6, { rotation: 90 })
    expect(sharedStretches(me, [turned, me], line)[0]).toMatchObject({ planned: false })
  })

  it('counts a neighbour that is a four-sided room as built the same way', () => {
    const next = quad(1, 0, 0, 6, 6, { tl: { x: 0, y: 0 }, tr: { x: 6, y: 0 }, br: { x: 6, y: 6 }, bl: { x: 0, y: 6 } })
    expect(sharedStretches(me, [next, me], line)[0]).toMatchObject({ planned: false })
  })

  it('shares a slanted wall between two four-sided rooms, whichever way it runs', () => {
    const a = quad(1, 0, 0, 6, 6, { tl: { x: 0, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 6, y: 6 }, bl: { x: 0, y: 6 } }) // right edge (5,0)-(6,6)
    const b = quad(2, 5, 0, 6, 6, { tl: { x: 0, y: 0 }, tr: { x: 6, y: 0 }, br: { x: 6, y: 6 }, bl: { x: 1, y: 6 } }) // left edge (6,6)-(5,0)
    const left = roomWallEdges(b).find((e) => e.key === 'left')
    const [stretch] = sharedStretches(b, [a, b], { a: left.a, b: left.b, inward: left.normal })
    expect(stretch.s0).toBeCloseTo(0, 9)
    expect(stretch.s1).toBeCloseTo(Math.hypot(1, 6), 9)
    expect(stretch.planned).toBe(false)
  })

  it('ignores a neighbour whose wall is switched off, one on another floor and itself', () => {
    expect(sharedStretches(me, [room(1, 0, 0, 6, 6, { walls: { top: true, right: false, bottom: true, left: true } }), me], line)).toEqual([])
    expect(sharedStretches(me, [room(1, 0, 0, 6, 6, { level: 1 }), me], line)).toEqual([])
    expect(sharedStretches(me, [me], line)).toEqual([])
  })

  it('ignores a wall that is further away than a wall thickness or two, or only touches at a corner', () => {
    expect(sharedStretches(me, [room(1, 0, 0, 5.9, 6), me], line)).toEqual([]) // 10 cm of gap
    expect(sharedStretches(me, [room(1, 0, 6, 6, 6), me], line)).toEqual([]) // meets at the corner, y = 6
  })

  it('puts up with a small gap, as the doorway sharing does', () => {
    expect(sharedStretches(me, [room(1, 0, 0, 5.97, 6), me], line)).toHaveLength(1)
  })

  it('ignores a wall that faces the same way (not a neighbour across the wall but a room around it)', () => {
    const inside = room(1, 6, 0, 3, 6) // its left wall is also at x = 6, but the room is on the same side
    expect(sharedStretches(me, [inside, me], line)).toEqual([])
  })

  it('lists several neighbours in order, without overlaps', () => {
    const stretches = sharedStretches(me, [room(1, 0, 0, 6, 2), room(3, 0, 3, 6, 3), me], line)
    expect(stretches).toHaveLength(2)
    expect(stretches[0].s1).toBeLessThanOrEqual(stretches[1].s0 + 1e-9)
  })
})
