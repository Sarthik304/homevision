import { describe, expect, it } from 'vitest'
import { doorSwingPoints, openingRange, slidOffset, wallMasonryPolygons, wallMasonryRects } from './wallPlan2d'
import { getRoomWallLayout } from './wallGeometry'

const H = 0.115
const room = (id, x, y, width, height, extra = {}) => ({
  id, x, y, width, height, shape: 'rect', rotation: 0, walls: { top: true, bottom: true, left: true, right: true }, doors: [], windows: [], ...extra,
})
const area = (rects) => rects.reduce((sum, r) => sum + r.w * r.h, 0)
const wallRects = (r, rooms, key, openings) => {
  const def = getRoomWallLayout(r, rooms).defs.find((d) => d.key === key)
  return wallMasonryRects(r, def, openings)
}

describe('wallMasonryRects', () => {
  const lone = room(1, 3, 2, 5, 4)

  it('draws all four walls of a lone room as a closed ring of full thickness', () => {
    const { defs } = getRoomWallLayout(lone, [lone])
    const rects = defs.flatMap((def) => wallMasonryRects(lone, def))
    expect(area(rects)).toBeCloseTo(4 * H * (5 + 4), 6)
  })

  it('measures from the room\'s own top-left corner, with the outside half sticking out past it', () => {
    const [top] = wallRects(lone, [lone], 'top')
    expect(top.x).toBeCloseTo(-H, 6)
    expect(top.y).toBeCloseTo(-H, 6)
    expect(top.w).toBeCloseTo(5 + 2 * H, 6)
    expect(top.h).toBeCloseTo(2 * H, 6)
  })

  it('leaves a gap where a door opens, as wide as the door', () => {
    const door = { offset: 0.5, width: 1 }
    const whole = area(wallRects(lone, [lone], 'bottom'))
    const cut = area(wallRects(lone, [lone], 'bottom', [door]))
    expect(whole - cut).toBeCloseTo(1 * 2 * H, 6)
  })

  it('only the room\'s own half is drawn where two rooms share a wall', () => {
    const a = room(1, 0, 0, 5, 4)
    const b = room(2, 5, 0, 4, 4)
    const [rightOfA] = wallRects(a, [a, b], 'right')
    expect(rightOfA.w).toBeCloseTo(H, 6) // half a wall; room b draws the other half
    expect(rightOfA.x).toBeCloseTo(5 - H, 6)
  })

  it('works for an L-shaped room too', () => {
    const l = room(1, 0, 0, 6, 5, { shape: 'L', notchWidth: 2, notchHeight: 2, walls: { top: true, right: true, bottom: true, left: true, notchV: true, notchH: true } })
    const { defs } = getRoomWallLayout(l, [l])
    expect(defs).toHaveLength(6)
    const rects = defs.flatMap((def) => wallMasonryRects(l, def))
    expect(area(rects)).toBeGreaterThan(0)
    rects.forEach((r) => expect(r.w * r.h).toBeGreaterThan(0))
  })
})

describe('openingRange', () => {
  it('centres the opening on its offset and keeps it on the wall', () => {
    expect(openingRange(10, { offset: 0.5, width: 2 })).toEqual([4, 6])
    expect(openingRange(10, { offset: 0, width: 2 })).toEqual([0, 2])
    expect(openingRange(10, { offset: 1, width: 2 })).toEqual([9, 10]) // cut off at the wall's end, as in 3D
    expect(openingRange(1, { offset: 0.5, width: 5 })).toEqual([0, 1])
  })
})

describe('doorSwingPoints', () => {
  it('sweeps a quarter circle from the closed door to the open one', () => {
    const points = doorSwingPoints([0, 0], [1, 0], [0, 1], 10, 4)
    expect(points).toHaveLength(10)
    expect(points[0]).toBeCloseTo(10, 6) // starts along the wall
    expect(points[1]).toBeCloseTo(0, 6)
    expect(points[8]).toBeCloseTo(0, 6) // ends square to it, into the room
    expect(points[9]).toBeCloseTo(10, 6)
  })

  it('keeps every point the door\'s width from the hinge', () => {
    const points = doorSwingPoints([5, 5], [0, 1], [-1, 0], 3)
    for (let i = 0; i < points.length; i += 2) expect(Math.hypot(points[i] - 5, points[i + 1] - 5)).toBeCloseTo(3, 6)
  })
})

describe('wallMasonryPolygons', () => {
  const T = 2 * H // the default wall thickness
  const quad = (id, x, y, width, height, corners, extra = {}) => room(id, x, y, width, height, { shape: 'quad', corners, ...extra })
  const square = (w, h) => ({ tl: { x: 0, y: 0 }, tr: { x: w, y: 0 }, br: { x: w, y: h }, bl: { x: 0, y: h } })
  // the shoelace formula, so the outlines can be compared with what they should add up to
  const polygonArea = (points) => Math.abs(points.reduce((sum, p, i) => sum + p.x * points[(i + 1) % points.length].y - points[(i + 1) % points.length].x * p.y, 0)) / 2
  const defsOf = (r, rooms = [r]) => getRoomWallLayout(r, rooms).defs
  const polygonsOf = (r, rooms, key, openings = []) => wallMasonryPolygons(r, defsOf(r, rooms).find((d) => d.key === key), openings)
  // distance from a point to the infinite line through two points
  const distance = (p, a, b) => Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / Math.hypot(b.x - a.x, b.y - a.y)

  it('draws a square-cornered four-sided room as a ring of full thickness, in four pieces that fit exactly', () => {
    const q = quad(1, 0, 0, 10, 8, square(10, 8))
    const all = ['top', 'right', 'bottom', 'left'].flatMap((key) => polygonsOf(q, [q], key))
    expect(all).toHaveLength(4)
    const ring = 10 * 8 - (10 - 2 * T) * (8 - 2 * T)
    expect(all.reduce((sum, polygon) => sum + polygonArea(polygon), 0)).toBeCloseTo(ring, 9)
  })

  it('has the outer face on the room\'s outline and the room-facing face a wall thickness inside it', () => {
    const corners = { tl: { x: 3, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 7, y: 8 }, bl: { x: 0, y: 6 } }
    const q = quad(1, 0, 0, 10, 8, corners)
    const [polygon] = polygonsOf(q, [q], 'right') // from the top right corner (10, 0) to the bottom right (7, 8)
    const [outerA, outerB, innerB, innerA] = polygon
    ;[outerA, outerB].forEach((p) => expect(distance(p, corners.tr, corners.br)).toBeCloseTo(0, 9))
    ;[innerA, innerB].forEach((p) => expect(distance(p, corners.tr, corners.br)).toBeCloseTo(T, 9))
    // and mitred: the room-facing face is shorter than the outer one at the sharp top right corner
    expect(Math.hypot(innerB.x - innerA.x, innerB.y - innerA.y)).toBeLessThan(Math.hypot(outerB.x - outerA.x, outerB.y - outerA.y) + 1e-9)
  })

  it('leaves a gap as wide as a door or a window, with each side still a whole piece', () => {
    const q = quad(1, 0, 0, 10, 8, square(10, 8))
    const pieces = polygonsOf(q, [q], 'top', [{ offset: 0.5, width: 1 }])
    expect(pieces).toHaveLength(2)
    const gap = Math.min(...pieces[1].map((p) => p.x)) - Math.max(...pieces[0].map((p) => p.x))
    expect(gap).toBeCloseTo(1, 9)
  })

  it('draws a wall shared with a four-sided neighbour as half its thickness, and one shared with a plain room not at all', () => {
    const a = quad(1, 0, 0, 6, 6, square(6, 6))
    const b = quad(2, 6, 0, 5, 6, square(5, 6))
    const [half] = polygonsOf(b, [a, b], 'left')
    expect(polygonArea(half)).toBeCloseTo(6 * (T / 2) - 0, 1) // 6 m of wall, half a thickness, its ends cut by mitres
    const plain = room(3, 0, 0, 6, 6)
    expect(polygonsOf(b, [plain, b], 'left')).toEqual([])
  })

  it('agrees with the rectangles for a wall that has no slant', () => {
    const turned = room(1, 0, 0, 6, 4, { rotation: 90 })
    const def = defsOf(turned).find((d) => d.key === 'top')
    const rects = wallMasonryRects(turned, def)
    const polygons = wallMasonryPolygons(turned, def)
    expect(polygons.reduce((sum, p) => sum + polygonArea(p), 0)).toBeCloseTo(rects.reduce((sum, r) => sum + r.w * r.h, 0), 9)
  })
})

describe('slidOffset', () => {
  it('turns where an opening was dragged to into its place along the wall, as a fraction', () => {
    expect(slidOffset(10, 2, 5)).toBe(0.5)
    expect(slidOffset(10, 2, 2.5)).toBe(0.25)
    expect(slidOffset(10, 2, 3.3333)).toBe(0.333) // to the thousandth
  })

  it('stops the opening at the ends of the wall, wholly on it', () => {
    expect(slidOffset(10, 2, -50)).toBe(0.1) // its left side against the start
    expect(slidOffset(10, 2, 0.4)).toBe(0.1)
    expect(slidOffset(10, 2, 99)).toBe(0.9) // its right side against the end
  })

  it('keeps an opening as wide as its wall, or wider, in the middle', () => {
    expect(slidOffset(2, 2, 0.3)).toBe(0.5)
    expect(slidOffset(2, 5, 1.9)).toBe(0.5)
  })

  it('has nothing to say for a wall with no length', () => {
    expect(slidOffset(0, 1, 3)).toBe(0.5)
  })
})
