// @vitest-environment jsdom
// What setting how thick the walls are does to the drawing of the walls, the areas, the walkthrough and the DXF.
import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { buildWallPlan } from './wallPlan'
import { boundaryWallThickness, facingStretches, getRoomWallLayout, halfAt } from './wallGeometry'
import { wallMasonryRects } from './wallPlan2d'
import { houseAreas } from './areas'
import { buildWalkSegments } from './walkGeometry'
import { planDxf } from './planDxf'
import { readDxf } from '../test/dxfCheck'
import { withPlanThickness, withRoomThickness } from './wallThickness'

const room = (id, x, y, width, height, extra = {}) => ({
  id, name: `R${id}`, x, y, width, height, shape: 'rect', rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true }, wallColors: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})

// every box of every wall as a rectangle in house coordinates
function boxes(rooms) {
  const plan = buildWallPlan(rooms)
  return rooms.flatMap((r) => (plan.get(r.id) ?? []).flatMap((def) => wallMasonryRects(r, def).map((b) => ({ room: r.id, key: def.key, x0: b.x + r.x, x1: b.x + b.w + r.x, y0: b.y + r.y, y1: b.y + b.h + r.y }))))
}
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
function expectNoOverlaps(list) {
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) expect(overlap(list[i], list[j])).toBeLessThan(1e-9)
}
const solidAt = (list, x, y) => list.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)

describe('a plan nobody set the walls of', () => {
  it('has a plain, one-thickness wall everywhere: no stretches told apart, half a wall each side', () => {
    ;[INITIAL_ROOMS, ...TEMPLATES.map((t) => buildTemplate(t.key))].forEach((rooms) => {
      buildWallPlan(rooms).forEach((defs) =>
        defs.forEach((def) => {
          expect(def.halves).toBeUndefined()
          expect(def.pictureDepth).toBe(0.115)
        })
      )
    })
  })

  it('measures the sample home as it always did', () => {
    const { carpet, builtUp } = houseAreas(INITIAL_ROOMS)
    expect(carpet).toBeCloseTo(90.60532148, 6)
    expect(builtUp).toBeCloseTo(108.79441148, 6)
  })

  it('is exactly the same drawing as one whose inner walls were set to the outer thickness', () => {
    const same = withPlanThickness(INITIAL_ROOMS, { outer: 0.23, inner: 0.23 })
    expect(JSON.stringify([...buildWallPlan(same)])).toBe(JSON.stringify([...buildWallPlan(INITIAL_ROOMS)]))
  })
})

describe('outer walls', () => {
  const single = [room(1, 0, 0, 5, 4)]

  it('take their share of the floor: carpet is the room less its walls, built-up reaches the outer faces', () => {
    const usual = houseAreas(single)
    expect(usual.carpet).toBeCloseTo(4.77 * 3.77, 6)
    expect(usual.builtUp).toBeCloseTo(5.23 * 4.23, 6)
    const thick = houseAreas(withPlanThickness(single, { outer: 0.3 }))
    expect(thick.carpet).toBeCloseTo(4.7 * 3.7, 6)
    expect(thick.builtUp).toBeCloseTo(5.3 * 4.3, 6)
    const thin = houseAreas(withPlanThickness(single, { outer: 0.115 }))
    expect(thin.carpet).toBeCloseTo(4.885 * 3.885, 6)
    expect(thin.builtUp).toBeCloseTo(5.115 * 4.115, 6)
  })

  it('draw as masonry of that thickness, with no overlaps', () => {
    const drawn = boxes(withPlanThickness(single, { outer: 0.3 }))
    expectNoOverlaps(drawn)
    expect(drawn.reduce((m, b) => Math.max(m, b.x1), -Infinity)).toBeCloseTo(5.15, 9)
    expect(drawn.reduce((m, b) => Math.min(m, b.x0), Infinity)).toBeCloseTo(-0.15, 9)
  })
})

describe('inner walls between rooms', () => {
  // a long wall shared along its middle: the first room's right wall, from y = 1 to y = 4, is the second room's left wall
  const pair = [room(1, 0, 0, 5, 4), room(2, 5, 1, 4, 6)]
  const thin = withPlanThickness(pair, { inner: 0.115 })

  it('are as thick as set where two rooms share them, and the outside walls stay as thick as they were', () => {
    const right = buildWallPlan(thin).get(1).find((d) => d.key === 'right')
    expect(right.halves).toEqual([
      { s0: 0, s1: 1, half: 0.115 },
      { s0: 1, s1: 4, half: 0.0575 },
    ])
    expect(halfAt(right, 0.5)).toBe(0.115)
    expect(halfAt(right, 2.5)).toBe(0.0575)
    expect(right.pictureDepth).toBe(0.115)
    expect(buildWallPlan(thin).get(1).find((d) => d.key === 'top').halves).toBeUndefined()
    expect(boundaryWallThickness(thin[0], thin, 'right')).toBeCloseTo(0.115, 9) // (in the middle of it, where it is shared)
    expect(boundaryWallThickness(thin[0], thin, 'top')).toBeCloseTo(0.23, 9)
  })

  it('draw exactly the strips an architect would, whatever the thickness, and never twice', () => {
    const drawn = boxes(thin)
    expectNoOverlaps(drawn)
    // the walls as strips: each edge is as thick as its stretch says, and capped at each end by half the wall it meets there
    const H = 0.115
    const h = 0.0575
    const strips = [
      [-H, 5 + H, -H, H], // room 1 top
      [-H, H, -H, 4 + H], // room 1 left
      [-H, 5 + h, 4 - H, 4 + H], // room 1 bottom, ending at the face of the thin wall
      [5 - H, 5 + H, -H, 1], // room 1 right, outside until the neighbour starts
      [5 - h, 5 + h, 1, 4 + H], // ...then shared, half as thick, down to the face of the bottom wall
      [5 - h, 9 + H, 1 - H, 1 + H], // room 2 top, starting at the face of the thin wall
      [9 - H, 9 + H, 1 - H, 7 + H], // room 2 right
      [5 - H, 9 + H, 7 - H, 7 + H], // room 2 bottom
      [5 - h, 5 + h, 1 - H, 4], // room 2 left, shared, from the face of the top wall
      [5 - H, 5 + H, 4, 7 + H], // ...then outside, from where the shared stretch ends
    ]
    const insideStrip = (x, y) => strips.some(([x0, x1, y0, y1]) => x > x0 && x < x1 && y > y0 && y < y1)
    const wrong = []
    for (let x = -0.3; x <= 9.3; x += 0.0213) {
      for (let y = -0.3; y <= 7.3; y += 0.0217) {
        if (solidAt(drawn, x, y) !== insideStrip(x, y)) wrong.push([+x.toFixed(3), +y.toFixed(3)])
      }
    }
    expect(wrong).toEqual([])
  })

  it('give the rooms more carpet, by the width of wall taken away along the length they share', () => {
    const before = houseAreas(pair)
    const after = houseAreas(thin)
    expect(after.carpet - before.carpet).toBeCloseTo((3 - 0.115) * 0.115, 6) // (the shared wall is 3 m, less the 115 mm the bottom wall takes at its end)
    expect(after.builtUp).toBeCloseTo(before.builtUp, 6) // (the outside of the house does not move)
  })

  it('also apply to the partitions drawn inside a room', () => {
    const rooms = [room(1, 0, 0, 5, 4, { interiorWalls: [{ id: 'p', x1: 2.5, y1: 0, x2: 2.5, y2: 4, thickness: 0.115, doors: [], windows: [], pictures: [] }] })]
    const set = withPlanThickness(rooms, { inner: 0.2 })
    expect(set[0].interiorWalls[0].thickness).toBe(0.2)
    expect(houseAreas(rooms).carpet - houseAreas(set).carpet).toBeCloseTo(4 * 0.085, 6)
  })

  it('stay one wall when they are thicker than the outside ones (the room with the thicker wall decides)', () => {
    const thick = withPlanThickness(pair, { inner: 0.4 })
    expectNoOverlaps(boxes(thick))
    expect(houseAreas(thick).carpet).toBeLessThan(houseAreas(pair).carpet)
  })

  it('keep working for L-shaped rooms and a grid of rooms', () => {
    const l = [room(1, 0, 0, 6, 5, { shape: 'L', notchWidth: 2, notchHeight: 2, walls: { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true } }), room(2, 6, 0, 3, 5), room(3, 0, 5, 9, 3)]
    expectNoOverlaps(boxes(withPlanThickness(l, { inner: 0.115 })))
    expectNoOverlaps(boxes(withPlanThickness(l, { outer: 0.115, inner: 0.3 })))
    expectNoOverlaps(boxes(withPlanThickness(INITIAL_ROOMS, { inner: 0.115 })))
    expectNoOverlaps(boxes(withPlanThickness(INITIAL_ROOMS, { outer: 0.3, inner: 0.1 })))
  })

  it('leave doors and windows where they are along the wall', () => {
    const open = [
      room(1, 0, 0, 5, 4, { doors: [{ id: 'd', wall: 'right', offset: 0.6, width: 0.9 }], windows: [{ id: 'w', wall: 'top', offset: 0.5, width: 1.2, height: 1.2 }] }),
      room(2, 5, 0, 4, 4, { doors: [{ id: 'd', wall: 'left', offset: 0.6, width: 0.9 }] }),
    ]
    const set = withPlanThickness(open, { outer: 0.3, inner: 0.1 })
    expect(set[0].doors).toBe(open[0].doors)
    expect(set[0].windows).toBe(open[0].windows)
    const length = (rooms) => getRoomWallLayout(rooms[0], rooms).defs.find((d) => d.key === 'right').length
    expect(length(set)).toBe(length(open)) // the wall is as long, so the same offset is the same place
  })
})

describe('rooms with a wall of their own thickness', () => {
  it('can differ from the plan: one room thick, its neighbour thin', () => {
    const pair = [room(1, 0, 0, 5, 4), room(2, 5, 0, 4, 4)]
    const mixed = pair.map((r) => (r.id === 1 ? withRoomThickness(r, 0.4) : r))
    expectNoOverlaps(boxes(mixed))
    expect(houseAreas(mixed).builtUp).toBeGreaterThan(houseAreas(pair).builtUp)
  })
})

describe('how the 3D view puts skirting and frames on a wall that is thicker in some places', () => {
  it('has a facing stretch at each depth, and none where something deeper lies alongside', () => {
    const layers = [
      { s0: 0, s1: 1, d0: 0.05, d1: 0.1 },
      { s0: 0, s1: 4, d0: 0, d1: 0.05 },
      { s0: 0, s1: 1, d0: -0.1, d1: 0 },
    ]
    expect(facingStretches(layers, 1)).toEqual([
      { extent: [0, 1], depth: 0.1 },
      { extent: [1, 4], depth: 0.05 },
    ])
    expect(facingStretches(layers, -1)).toEqual([{ extent: [0, 1], depth: 0.1 }])
  })

  it('finds the facing stretches of a real stepped wall', () => {
    const thin = withPlanThickness([room(1, 0, 0, 5, 4), room(2, 5, 1, 4, 6)], { inner: 0.115 })
    const right = buildWallPlan(thin).get(1).find((d) => d.key === 'right')
    const found = facingStretches(right.layers, 1)
    expect(found.some((f) => Math.abs(f.depth - 0.115) < 1e-9)).toBe(true)
    expect(found.some((f) => Math.abs(f.depth - 0.0575) < 1e-9 && f.extent[0] >= 0.99 && f.extent[1] <= 4.01)).toBe(true)
  })
})

describe('walking through a house with thicker or thinner walls', () => {
  const segmentsOn = (rooms) => buildWalkSegments(rooms, 0, { leaves: false, furniture: false })

  it('bumps into the walls at their thickness, a stretch at a time where a wall is thicker in places', () => {
    const thin = withPlanThickness([room(1, 0, 0, 5, 4), room(2, 5, 1, 4, 6)], { inner: 0.115 })
    const onRight = segmentsOn(thin).filter((s) => Math.abs(s.ax - 5) < 1e-9 && Math.abs(s.bx - 5) < 1e-9 && s.az < s.bz && s.bz <= 4 + 1e-9 && s.ax === s.bx)
    const radii = onRight.map((s) => +s.r.toFixed(4))
    expect(radii).toContain(0.115) // outside, from y = 0 to 1
    expect(radii).toContain(0.0575) // shared
  })

  it('treats a plan nobody set as ever: walls 0.23 thick all along', () => {
    segmentsOn([room(1, 0, 0, 5, 4)]).forEach((s) => expect(s.r).toBeCloseTo(0.115, 9))
  })

  it('leaves a thick wall as easy to walk through at a doorway as the usual one', () => {
    const doorway = (thickness) => {
      const rooms = withPlanThickness([room(1, 0, 0, 5, 4, { doors: [{ id: 'd', wall: 'top', offset: 0.5, width: 0.9 }] })], { outer: thickness })
      const top = segmentsOn(rooms).filter((s) => s.az === s.bz && Math.abs(s.az) < 1e-9).sort((a, b) => a.ax - b.ax)
      expect(top).toHaveLength(2)
      return { clear: top[1].ax - top[0].bx - top[0].r - top[1].r, r: top[0].r }
    }
    expect(doorway(0.23).clear).toBeCloseTo(0.67, 9)
    expect(doorway(0.6).clear).toBeCloseTo(0.67, 9) // (the rounded ends of a thicker wall are pulled back by the extra)
    expect(doorway(0.6).r).toBeCloseTo(0.3, 9)
  })
})

describe('the DXF', () => {
  const dxfOf = (rooms) => readDxf(planDxf({ rooms, unit: 'm', north: null, title: 'Plan' }).dxf)
  const onLayer = (file, layer, type) => file.entities.filter((e) => e.layer === layer && (!type || e.type === type))
  const box = (points) => ({ left: Math.min(...points.map((p) => p[0])), right: Math.max(...points.map((p) => p[0])), bottom: Math.min(...points.map((p) => p[1])), top: Math.max(...points.map((p) => p[1])) })

  it('follows the thickness of the outer walls', () => {
    const loops = onLayer(dxfOf(withPlanThickness([room(1, 0, 0, 4, 3)], { outer: 0.3 })), 'WALLS', 'POLYLINE').map((e) => box(e.points))
    const [outer, inner] = loops.sort((a, b) => b.right - b.left - (a.right - a.left))
    expect(outer.right - outer.left).toBeCloseTo(4300, 3)
    expect(inner.right - inner.left).toBeCloseTo(3700, 3)
  })

  it('follows the thickness of the inner walls between rooms', () => {
    const widths = (rooms) =>
      onLayer(dxfOf(rooms), 'WALLS', 'POLYLINE')
        .map((e) => box(e.points))
        .map((b) => Math.round((b.right - b.left) * 10) / 10)
        .sort((a, b) => a - b)
    const pair = [room(1, 0, 0, 4, 3), room(2, 4, 0, 4, 3)]
    expect(widths(pair)).toEqual([3770, 3770, 8230])
    expect(widths(withPlanThickness(pair, { inner: 0.1 }))).toEqual([3835, 3835, 8230]) // each room gains half of the 130 mm the shared wall lost (4 m, less 115 mm of outside wall and 50 mm of shared)
  })

  it('draws a window across the wall as thick as it is where the window is', () => {
    const rooms = withPlanThickness(
      [room(1, 0, 0, 5, 4, { windows: [{ id: 'a', wall: 'right', offset: 0.7, width: 1, height: 1 }, { id: 'b', wall: 'top', offset: 0.5, width: 1, height: 1 }] }), room(2, 5, 1, 4, 6)],
      { inner: 0.115 }
    )
    const lines = onLayer(dxfOf(rooms), 'WINDOWS', 'LINE')
    const spread = (group) => Math.max(...group.map((l) => l.points[0][0])) - Math.min(...group.map((l) => l.points[0][0]))
    const vertical = lines.filter((l) => Math.abs(l.points[0][0] - l.points[1][0]) < 1e-6) // across a side wall: the lines run up the plan
    const horizontal = lines.filter((l) => Math.abs(l.points[0][1] - l.points[1][1]) < 1e-6)
    expect(horizontal).toHaveLength(3)
    expect(vertical).toHaveLength(3)
    expect(spread(vertical)).toBeCloseTo(115, 3) // in the shared stretch of the right wall
    expect(Math.max(...horizontal.map((l) => l.points[0][1])) - Math.min(...horizontal.map((l) => l.points[0][1]))).toBeCloseTo(230, 3) // in the outside top wall
  })
})
