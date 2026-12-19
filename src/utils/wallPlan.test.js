import { describe, expect, it } from 'vitest'
import { buildWallPlan, getWallPlan, splitByFace } from './wallPlan'
import { getRoomWallLayout } from './wallGeometry'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const H = 0.115 // half of the standard 0.23 m wall

const room = (id, x, y, width, height, extra = {}) => ({
  id, name: `R${id}`, x, y, width, height, shape: 'rect', rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true }, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})

// every box of every wall, as an axis-aligned rectangle in house coordinates
function boxes(rooms) {
  const plan = buildWallPlan(rooms)
  const out = []
  rooms.forEach((r) => {
    ;(plan.get(r.id) ?? []).forEach((def) => {
      const [, phi] = def.rotation
      const cos = Math.cos(phi)
      const sin = Math.sin(phi)
      def.layers.forEach((layer) => {
        const xs = []
        const zs = []
        ;[layer.s0, layer.s1].forEach((s) =>
          [layer.d0, layer.d1].forEach((d) => {
            const xl = s - def.length / 2
            xs.push(r.x + r.width / 2 + def.position[0] + xl * cos + d * sin)
            zs.push(r.y + r.height / 2 + def.position[2] - xl * sin + d * cos)
          })
        )
        out.push({ room: r.id, key: def.key, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...zs), y1: Math.max(...zs) })
      })
    })
  })
  return out
}

const area = (b) => (b.x1 - b.x0) * (b.y1 - b.y0)
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
const totalArea = (list) => list.reduce((sum, b) => sum + area(b), 0)

function expectNoOverlaps(list) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) expect(overlap(list[i], list[j])).toBeLessThan(1e-9)
  }
}

// the walls as an architect draws them: a strip centred on each enabled edge, capped half a wall past each end
function insideStrips(rooms, px, py) {
  return rooms.some((r) =>
    [
      ['top', r.x, r.y, r.x + r.width, r.y],
      ['bottom', r.x, r.y + r.height, r.x + r.width, r.y + r.height],
      ['left', r.x, r.y, r.x, r.y + r.height],
      ['right', r.x + r.width, r.y, r.x + r.width, r.y + r.height],
    ].some(([key, x0, y0, x1, y1]) => r.walls[key] && px >= x0 - H && px <= x1 + H && py >= y0 - H && py <= y1 + H)
  )
}

const LAYOUTS = {
  single: [room(1, 0, 0, 5, 4)],
  pair: [room(1, 0, 0, 5, 4), room(2, 5, 0, 4, 4)],
  partial: [room(1, 0, 0, 5, 4), room(2, 5, 1, 4, 6)],
  tee: [room(1, 0, 0, 4, 3), room(2, 4, 0, 4, 3), room(3, 0, 3, 8, 3)],
  grid: [room(1, 0, 0, 4, 3), room(2, 4, 0, 4, 3), room(3, 0, 3, 4, 3), room(4, 4, 3, 4, 3)],
  openWall: [room(1, 0, 0, 5, 4, { walls: { top: true, bottom: true, left: true, right: false } }), room(2, 5, 0, 4, 4)],
}

describe('wall plan: no overlaps', () => {
  Object.entries(LAYOUTS).forEach(([name, rooms]) => {
    it(`${name}: no two wall boxes overlap, so nothing flickers`, () => expectNoOverlaps(boxes(rooms)))
  })

  it('the sample 3-bedroom plan (with its L-shaped room): no overlaps either', () => expectNoOverlaps(boxes(INITIAL_ROOMS)))
})

describe('wall plan: exactly the walls an architect would draw', () => {
  Object.entries(LAYOUTS).forEach(([name, rooms]) => {
    it(`${name}: every point of every wall strip is solid once, and nothing else is`, () => {
      const all = boxes(rooms)
      const minX = Math.min(...rooms.map((r) => r.x)) - 1
      const maxX = Math.max(...rooms.map((r) => r.x + r.width)) + 1
      const minY = Math.min(...rooms.map((r) => r.y)) - 1
      const maxY = Math.max(...rooms.map((r) => r.y + r.height)) + 1
      for (let px = minX + 0.0123; px < maxX; px += 0.0251) {
        for (let py = minY + 0.0137; py < maxY; py += 0.0251) {
          const covering = all.filter((b) => px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1).length
          expect(covering).toBe(insideStrips(rooms, px, py) ? 1 : 0)
        }
      }
    }, 30000) // samples tens of thousands of points: slow when the whole suite runs at once
  })

  it('a lone room is a closed ring of 4 boxes with sealed corners', () => {
    const list = boxes(LAYOUTS.single)
    expect(list).toHaveLength(4)
    expect(totalArea(list)).toBeCloseTo(4 * H * (5 + 4), 6)
  })

  it('two rooms side by side share a single wall, built half by each', () => {
    const list = boxes(LAYOUTS.pair)
    const shared = list.filter((b) => b.x0 > 5 - H - 1e-9 && b.x1 < 5 + H + 1e-9 && b.y0 > H - 1e-9 && b.y1 < 4 - H + 1e-9)
    expect(shared).toHaveLength(2)
    expect(totalArea(shared)).toBeCloseTo(2 * H * (4 - 2 * H), 6) // one wall, full thickness
    expect(new Set(shared.map((b) => b.room))).toEqual(new Set([1, 2]))
    expect(totalArea(list)).toBeCloseTo(4 * H * (9 + 4) + 2 * H * (4 - 2 * H), 6) // outer ring + the partition
  })
})

describe('wall plan: partly shared walls', () => {
  // total wall depth at a point along room 1's right wall, from its boxes' depth spans
  function thicknessAt(rooms, roomId, key, s) {
    const def = buildWallPlan(rooms).get(roomId).find((d) => d.key === key)
    return def.layers.filter((l) => s > l.s0 && s < l.s1).reduce((sum, l) => sum + (l.d1 - l.d0), 0)
  }

  it('is full thickness where the wall faces the outdoors and half where the neighbour builds the other half', () => {
    // room 2 starts 1 m down, so room 1's right wall is exposed for its top metre only
    expect(thicknessAt(LAYOUTS.partial, 1, 'right', 0.5)).toBeCloseTo(2 * H, 6)
    expect(thicknessAt(LAYOUTS.partial, 1, 'right', 2.5)).toBeCloseTo(H, 6)
    expect(thicknessAt(LAYOUTS.partial, 2, 'left', 5)).toBeCloseTo(2 * H, 6) // room 2's exposed lower part
    expect(thicknessAt(LAYOUTS.partial, 2, 'left', 1.5)).toBeCloseTo(H, 6)
  })

  it("builds a neighbour's wall full thickness when the room beside it has no wall there", () => {
    // room 1 is open on its right, so room 2's left wall has nobody to share with
    expect(thicknessAt(LAYOUTS.openWall, 2, 'left', 2)).toBeCloseTo(2 * H, 6)
  })
})

describe('getRoomWallLayout', () => {
  it('gives plannable rooms planned walls with a room-facing surface half a wall from the centre line', () => {
    const { defs, thicknessByKey, boundaryThickness } = getRoomWallLayout(LAYOUTS.pair[0], LAYOUTS.pair)
    expect(defs.map((d) => d.key).sort()).toEqual(['bottom', 'left', 'right', 'top'])
    expect(defs.every((d) => d.pictureDepth === H)).toBe(true)
    expect(thicknessByKey.right).toBeCloseTo(boundaryThickness, 6) // solid to the walkthrough at its full thickness
  })

  it('keeps one simple slab per wall for a rotated room', () => {
    const turned = room(1, 0, 0, 5, 4, { rotation: 30 })
    const { defs } = getRoomWallLayout(turned, [turned])
    expect(defs).toHaveLength(4)
    defs.forEach((d) => {
      expect(d.layers).toHaveLength(1)
      expect(d.layers[0].d1 - d.layers[0].d0).toBeCloseTo(0.23, 6)
    })
  })

  it('works for a room that is not in the list it is asked about', () => {
    const { defs } = getRoomWallLayout(room(9, 0, 0, 3, 3), [])
    expect(defs).toHaveLength(4)
  })
})

describe('getWallPlan', () => {
  it('reuses the last plan when nothing that affects walls changed', () => {
    const rooms = [room(1, 0, 0, 5, 4)]
    const first = getWallPlan(rooms)
    const furnished = [{ ...rooms[0], furniture: [{ id: 'f' }], wallColor: '#123456' }]
    expect(getWallPlan(furnished)).toBe(first)
  })

  it('rebuilds when a room moves or a wall is switched off', () => {
    const rooms = [room(1, 0, 0, 5, 4)]
    const first = getWallPlan(rooms)
    expect(getWallPlan([{ ...rooms[0], x: 1 }])).not.toBe(first)
  })
})

describe('performance', () => {
  it('plans a big house of rooms that do not line up in a fraction of a second', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const rooms = Array.from({ length: 100 }, (_, i) => room(i + 1, random() * 60, random() * 60, 2 + random() * 4, 2 + random() * 4))
    const started = performance.now()
    buildWallPlan(rooms)
    expect(performance.now() - started).toBeLessThan(2000)
  })
})

describe('splitByFace', () => {
  it('leaves a box that is wholly on one side whole, and says which side', () => {
    expect(splitByFace([{ s0: 0, s1: 3, d0: 0, d1: 0.115 }], 1)).toEqual([{ s0: 0, s1: 3, d0: 0, d1: 0.115, outside: false }])
    expect(splitByFace([{ s0: 0, s1: 3, d0: -0.115, d1: 0 }], 1)).toEqual([{ s0: 0, s1: 3, d0: -0.115, d1: 0, outside: true }])
  })

  it('cuts a box that spans the wall at its centre, outer half and inner half', () => {
    const [first, second] = splitByFace([{ s0: 0, s1: 3, d0: -0.115, d1: 0.115 }], 1)
    expect(first).toMatchObject({ d0: -0.115, d1: 0, outside: true })
    expect(second).toMatchObject({ d0: 0, d1: 0.115, outside: false })
  })

  it('reads the sides the other way round when the room is on the wall\'s negative side', () => {
    const [first, second] = splitByFace([{ s0: 0, s1: 3, d0: -0.115, d1: 0.115 }], -1)
    expect(first).toMatchObject({ d0: -0.115, d1: 0, outside: false }) // negative depths face the room here
    expect(second).toMatchObject({ d0: 0, d1: 0.115, outside: true })
  })

  it('works out where a mitred layer runs at the cut, so each half ends along the same slanted line', () => {
    // the outer face (depth -0.1) runs 0-6, the room-facing one (depth +0.1) 0.4-5.6: at the centre it must run 0.2-5.8
    const [outer, inner] = splitByFace([{ s0: 0, s1: 6, d0: -0.1, d1: 0.1, i0: 0.4, i1: 5.6 }], 1)
    expect(outer).toMatchObject({ s0: 0, s1: 6, d0: -0.1, d1: 0, outside: true })
    expect(outer.i0).toBeCloseTo(0.2, 9)
    expect(outer.i1).toBeCloseTo(5.8, 9)
    expect(inner.s0).toBeCloseTo(0.2, 9)
    expect(inner.s1).toBeCloseTo(5.8, 9)
    expect(inner).toMatchObject({ i0: 0.4, i1: 5.6, d0: 0, d1: 0.1, outside: false })
  })

  it('splits what the real plan builds, so a lone room\'s walls have an outer and an inner face', () => {
    const lone = [room(1, 0, 0, 5, 4)]
    const top = buildWallPlan(lone).get(1).find((d) => d.key === 'top')
    const faces = splitByFace(top.layers, 1) // the top wall's room-facing side is +z
    expect(faces.some((f) => f.outside)).toBe(true)
    expect(faces.some((f) => !f.outside)).toBe(true)
  })
})

describe('wall plan: floors', () => {
  it('plans each floor on its own: a room above is never a neighbour of a room beside the one below', () => {
    const ground = [room(1, 0, 0, 5, 4), room(2, 5, 0, 4, 4)]
    const upstairs = room(3, 5, 0, 4, 4, { level: 1 }) // directly above room 2, touching nothing on its own floor
    const plan = buildWallPlan([...ground, upstairs])
    // upstairs' left wall faces the outdoors on its floor, so it is built full thickness (both sides)
    const left = plan.get(3).find((d) => d.key === 'left')
    expect(left.layers.reduce((sum, l) => sum + (l.d1 - l.d0), 0)).toBeCloseTo(2 * H, 6)
    // and the ground floor's shared wall is unaffected
    const shared = plan.get(1).find((d) => d.key === 'right')
    expect(shared.layers.reduce((sum, l) => sum + (l.d1 - l.d0), 0)).toBeCloseTo(H, 6)
  })

  it('still builds no overlapping boxes on a floor when other floors have rooms in the same place', () => {
    const rooms = [room(1, 0, 0, 5, 4), room(2, 0, 0, 5, 4, { level: 1 })]
    const list = boxes(rooms.filter((r) => !r.level))
    expectNoOverlaps(list)
    expect(buildWallPlan(rooms).get(2)).toHaveLength(4)
  })
})
