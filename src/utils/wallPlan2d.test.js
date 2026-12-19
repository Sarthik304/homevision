import { describe, expect, it } from 'vitest'
import { doorSwingPoints, openingRange, wallMasonryRects } from './wallPlan2d'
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
