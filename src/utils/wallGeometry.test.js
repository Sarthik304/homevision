import { describe, expect, it } from 'vitest'
import { getLEdges } from '../constants/lshape'
import { getQuadEdges } from '../constants/quad'
import { wallsToDraw, cornerCut, faceDepthAt, farFaceDepth, faceStretch, getLWallDefs, getQuadWallDefs, getRectWallDefs, getRoomWallLayout, mitreInset, pieceFace, wallInwardSign, WALL_THICKNESS } from './wallGeometry'

// Same rotation convention getLWallDefs relies on (three.js's RotationY matrix): every wall's
// rotation here is an exact multiple of 90° (since L-shape edges are always axis-aligned), so
// plain trig reproduces it exactly without needing to import three.js into a unit test.
function localToWorld(def, lx, lz) {
  const theta = def.rotation[1]
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  return {
    x: lx * cos + lz * sin + def.position[0],
    z: -lx * sin + lz * cos + def.position[2],
  }
}

function footprintAABB(def) {
  const half = WALL_THICKNESS / 2
  const xs = []
  const zs = []
  ;[def.trimStart, def.length - def.trimEnd].forEach((lx) => {
    ;[-half, half].forEach((lz) => {
      const { x, z } = localToWorld(def, lx - def.length / 2, lz)
      xs.push(x)
      zs.push(z)
    })
  })
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
}

// two footprints "touch" if their AABBs overlap or share a boundary on both axes — a gap on
// either axis means the walls don't actually meet at that corner
function boxesTouch(a, b, eps = 1e-6) {
  const xOverlap = a.minX <= b.maxX + eps && b.minX <= a.maxX + eps
  const zOverlap = a.minZ <= b.maxZ + eps && b.minZ <= a.maxZ + eps
  return xOverlap && zOverlap
}

describe('getLWallDefs', () => {
  const width = 10
  const height = 8
  const notchWidth = 4
  const notchHeight = 3

  it('produces one wall def per L-shape edge, in the same order', () => {
    const edges = getLEdges(width, height, notchWidth, notchHeight)
    const defs = getLWallDefs(width, height, notchWidth, notchHeight)
    expect(defs.map((d) => d.key)).toEqual(edges.map((e) => e.key))
  })

  it('only trims vertical (x-constant) edges', () => {
    const defs = getLWallDefs(width, height, notchWidth, notchHeight)
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]))
    expect(byKey.top.trimStart).toBe(0)
    expect(byKey.top.trimEnd).toBe(0)
    expect(byKey.bottom.trimStart).toBe(0)
    expect(byKey.bottom.trimEnd).toBe(0)
    expect(byKey.notchH.trimStart).toBe(0)
    expect(byKey.notchH.trimEnd).toBe(0)
    expect(byKey.left.trimStart).toBe(WALL_THICKNESS)
    expect(byKey.left.trimEnd).toBe(WALL_THICKNESS)
    expect(byKey.right.trimStart).toBe(WALL_THICKNESS)
    expect(byKey.right.trimEnd).toBe(WALL_THICKNESS)
  })

  it("trims notchV's start (convex corner with top) but not its end (reflex corner with notchH)", () => {
    const defs = getLWallDefs(width, height, notchWidth, notchHeight)
    const notchV = defs.find((d) => d.key === 'notchV')
    expect(notchV.trimStart).toBe(WALL_THICKNESS)
    expect(notchV.trimEnd).toBe(0)
  })

  describe('every wall meets its neighbor with no gap', () => {
    const edges = getLEdges(width, height, notchWidth, notchHeight)
    const defs = getLWallDefs(width, height, notchWidth, notchHeight)
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]))

    it.each(edges.map((e, i) => [e.key, edges[(i + 1) % edges.length].key]))(
      '%s wall touches %s wall',
      (fromKey, toKey) => {
        expect(boxesTouch(footprintAABB(byKey[fromKey]), footprintAABB(byKey[toKey]))).toBe(true)
      }
    )
  })

  it('would leave a gap at the reflex corner if notchV were trimmed like every other vertical edge (guards against reverting the fix)', () => {
    const defs = getLWallDefs(width, height, notchWidth, notchHeight)
    const notchH = defs.find((d) => d.key === 'notchH')
    const buggyNotchV = { ...defs.find((d) => d.key === 'notchV'), trimEnd: WALL_THICKNESS }
    expect(boxesTouch(footprintAABB(buggyNotchV), footprintAABB(notchH))).toBe(false)
  })

  // a door/window's `offset` (0-1) must land on the same physical point in 2D (FloorPlanEditor,
  // which walks edge.from -> edge.to as offset goes 0 -> 1) and 3D (this wall def's local x-axis,
  // offset*length from the wall's start). Otherwise dragging a door in 2D moves it to the mirrored
  // spot in 3D — this caught top/notchH/bottom all being reversed before the atan2 sign fix.
  it('offset 0 lands on edge.from and offset 1 lands on edge.to, in both 2D and 3D', () => {
    const edges = getLEdges(width, height, notchWidth, notchHeight)
    const defs = getLWallDefs(width, height, notchWidth, notchHeight)
    edges.forEach((edge, i) => {
      const def = defs[i]
      const atOffset = (offset) => {
        const { x, z } = localToWorld(def, offset * def.length - def.length / 2, 0)
        return { x: x + width / 2, y: z + height / 2 }
      }
      // loose tolerance: position carries a WALL_INSET (0.05m) nudge along the wall's normal
      // that from/to don't have — plenty tight to still fail hard on an actual from/to swap
      const start = atOffset(0)
      const end = atOffset(1)
      expect(start.x).toBeCloseTo(edge.from.x, 0)
      expect(start.y).toBeCloseTo(edge.from.y, 0)
      expect(end.x).toBeCloseTo(edge.to.x, 0)
      expect(end.y).toBeCloseTo(edge.to.y, 0)
    })
  })
})

// getRectWallDefs is a second, independent hand-written implementation of the same idea as
// getLWallDefs above (see the file-level comment on why it isn't unified onto one code path) —
// its own parity test here is what would have caught the original top/left offset-reversal bug,
// and what stops a future edit to either implementation from silently drifting out of sync again.
describe('getRectWallDefs', () => {
  const width = 10
  const height = 8

  it('every wall meets its neighbor with no gap', () => {
    const defs = getRectWallDefs(width, height)
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]))
    const cycle = ['top', 'right', 'bottom', 'left']
    cycle.forEach((key, i) => {
      const nextKey = cycle[(i + 1) % cycle.length]
      expect(boxesTouch(footprintAABB(byKey[key]), footprintAABB(byKey[nextKey]))).toBe(true)
    })
  })

  // must match FloorPlanEditor's RoomWalls (2D): offset 0 is the left end for top/bottom walls
  // and the top end for left/right walls — this is exactly the convention that 'top' and 'left'
  // got backwards before the rotation fix (see Room3D.jsx's rect wallDefs / getRectWallDefs)
  it('offset 0/1 land on the same room-local points as the 2D editor, for every wall', () => {
    const expected = {
      top: { from: { x: 0, y: 0 }, to: { x: width, y: 0 } },
      bottom: { from: { x: 0, y: height }, to: { x: width, y: height } },
      left: { from: { x: 0, y: 0 }, to: { x: 0, y: height } },
      right: { from: { x: width, y: 0 }, to: { x: width, y: height } },
    }
    const defs = getRectWallDefs(width, height)
    defs.forEach((def) => {
      const { from, to } = expected[def.key]
      const atOffset = (offset) => {
        const { x, z } = localToWorld(def, offset * def.length - def.length / 2, 0)
        return { x: x + width / 2, y: z + height / 2 }
      }
      // loose tolerance: position carries a WALL_INSET (0.05m) nudge that from/to don't have —
      // plenty tight to still fail hard on an actual from/to swap
      const start = atOffset(0)
      const end = atOffset(1)
      expect(start.x).toBeCloseTo(from.x, 0)
      expect(start.y).toBeCloseTo(from.y, 0)
      expect(end.x).toBeCloseTo(to.x, 0)
      expect(end.y).toBeCloseTo(to.y, 0)
    })
  })
})

describe('getQuadWallDefs', () => {
  const width = 10
  const height = 8
  // a trapezoid: top edge shifted right and shortened, so 'left' is a genuinely slanted edge —
  // unlike every L-shape/rect edge, which is always axis-aligned
  const corners = { tl: { x: 2, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 10, y: 8 }, bl: { x: 0, y: 8 } }

  it('produces one wall def per quad edge, in the same order', () => {
    const edges = getQuadEdges(corners)
    const defs = getQuadWallDefs(corners, width, height)
    expect(defs.map((d) => d.key)).toEqual(edges.map((e) => e.key))
  })

  it('leaves every wall untrimmed, unlike the fixed 90°-tuned trims on rect/L walls', () => {
    const defs = getQuadWallDefs(corners, width, height)
    defs.forEach((def) => {
      expect(def.trimStart).toBe(0)
      expect(def.trimEnd).toBe(0)
    })
  })

  it('drops a wall whose two corners have collapsed onto each other instead of producing a zero-length def', () => {
    const collapsed = { ...corners, tl: corners.tr } // 'top' edge has zero length
    const defs = getQuadWallDefs(collapsed, width, height)
    expect(defs.map((d) => d.key)).not.toContain('top')
  })

  it('every wall meets its neighbor with no gap, including across the slanted edge', () => {
    const defs = getQuadWallDefs(corners, width, height)
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]))
    const cycle = ['top', 'right', 'bottom', 'left']
    cycle.forEach((key, i) => {
      const nextKey = cycle[(i + 1) % cycle.length]
      expect(boxesTouch(footprintAABB(byKey[key]), footprintAABB(byKey[nextKey]))).toBe(true)
    })
  })

  // exercises localToWorld's rotation matrix at a genuinely non-90°-multiple angle (the slanted
  // 'left' edge) — every L-shape/rect edge above only ever hits exact right angles
  it('offset 0 lands on edge.from and offset 1 lands on edge.to, for every wall including the slanted one', () => {
    const edges = getQuadEdges(corners)
    const defs = getQuadWallDefs(corners, width, height)
    edges.forEach((edge, i) => {
      const def = defs[i]
      const atOffset = (offset) => {
        const { x, z } = localToWorld(def, offset * def.length - def.length / 2, 0)
        return { x: x + width / 2, y: z + height / 2 }
      }
      const start = atOffset(0)
      const end = atOffset(1)
      expect(start.x).toBeCloseTo(edge.from.x, 0)
      expect(start.y).toBeCloseTo(edge.from.y, 0)
      expect(end.x).toBeCloseTo(edge.to.x, 0)
      expect(end.y).toBeCloseTo(edge.to.y, 0)
    })
  })
})

describe('mitreInset', () => {
  it('is a whole thickness at a square corner, nothing along a straight run, and less at a wider corner', () => {
    expect(mitreInset(Math.PI / 2, 0.23, 5)).toBeCloseTo(0.23, 9)
    expect(mitreInset(0, 0.23, 5)).toBeCloseTo(0, 9)
    expect(mitreInset(Math.PI / 4, 0.23, 5)).toBeCloseTo(0.23 * Math.tan(Math.PI / 8), 9) // a corner of 135 degrees
  })

  it('is more at a sharper corner, and negative where the corner points into the room', () => {
    expect(mitreInset((2 * Math.PI) / 3, 0.23, 5)).toBeGreaterThan(0.23) // a corner of 60 degrees
    expect(mitreInset(-Math.PI / 2, 0.23, 5)).toBeCloseTo(-0.23, 9)
  })

  it('never takes more than 45% of a short wall, and stays finite at a hair-thin corner', () => {
    expect(mitreInset(Math.PI / 2, 0.23, 0.2)).toBeCloseTo(0.09, 9)
    expect(Number.isFinite(mitreInset(Math.PI, 0.23, 5))).toBe(true)
    expect(mitreInset(Math.PI, 0.23, 5)).toBeLessThanOrEqual(2.25)
  })
})

describe('mitred corners of a four-sided room', () => {
  const width = 10
  const height = 8
  const t = WALL_THICKNESS
  // a skewed quad: one sharp corner (top right, about 69 degrees) and one wide one (top left, about 117 degrees)
  const skewed = { tl: { x: 3, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 7, y: 8 }, bl: { x: 0, y: 6 } }
  // a point on a wall, in the room's own frame: `s` along it from its start, `d` across it (outer face -t/2, room-facing +t/2)
  const at = (def, s, d) => {
    const { x, z } = localToWorld(def, s - def.length / 2, d)
    return { x: x + width / 2, y: z + height / 2 }
  }

  it('has each wall end exactly where the next wall begins, on both the outer and the room-facing face', () => {
    const defs = getQuadWallDefs(skewed, width, height)
    defs.forEach((def, i) => {
      const next = defs[(i + 1) % defs.length]
      const outerEnd = at(def, def.length, -t / 2)
      const outerStart = at(next, 0, -t / 2)
      const innerEnd = at(def, def.length - def.slant[1], t / 2)
      const innerStart = at(next, next.slant[0], t / 2)
      expect(outerEnd.x).toBeCloseTo(outerStart.x, 9)
      expect(outerEnd.y).toBeCloseTo(outerStart.y, 9)
      expect(innerEnd.x).toBeCloseTo(innerStart.x, 9)
      expect(innerEnd.y).toBeCloseTo(innerStart.y, 9)
    })
  })

  it('puts the outer corner on the room outline and the inner corner a thickness inside it', () => {
    const defs = getQuadWallDefs(skewed, width, height)
    const topRight = at(defs[0], defs[0].length, -t / 2) // where the top wall ends
    expect(topRight.x).toBeCloseTo(10, 9)
    expect(topRight.y).toBeCloseTo(0, 9)
    // the inner corner is t from both edges meeting there: the top edge (y = 0) and the right one
    const inner = at(defs[0], defs[0].length - defs[0].slant[1], t / 2)
    expect(inner.y).toBeCloseTo(t, 9)
    const right = { dx: 7 - 10, dy: 8 }
    const distance = Math.abs(right.dx * (inner.y - 0) - right.dy * (inner.x - 10)) / Math.hypot(right.dx, right.dy)
    expect(distance).toBeCloseTo(t, 9)
  })

  it('slants more at the sharp corner than the square one, and less at the wide one', () => {
    const [top, right, , left] = getQuadWallDefs(skewed, width, height)
    expect(top.slant[1]).toBeGreaterThan(t) // the sharp corner, where top meets right
    expect(top.slant[0]).toBeLessThan(t) // the wide one, where left meets top
    expect(right.slant[0]).toBeCloseTo(top.slant[1], 9) // both walls at a corner give up the same amount
    expect(left.slant[1]).toBeCloseTo(top.slant[0], 9)
  })

  it('is a straight cut of a whole thickness at every corner of a plain rectangle', () => {
    const rectangle = { tl: { x: 0, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 10, y: 8 }, bl: { x: 0, y: 8 } }
    getQuadWallDefs(rectangle, width, height).forEach((def) => def.slant.forEach((m) => expect(m).toBeCloseTo(t, 9)))
  })

  it('turns the other way at a corner that points into the room', () => {
    // bottom-right corner pushed in past the diagonal: an arrowhead
    const arrowhead = { tl: { x: 0, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 4, y: 3 }, bl: { x: 0, y: 8 } }
    const defs = getQuadWallDefs(arrowhead, width, height)
    const reflex = defs.find((d) => d.key === 'right').slant[1] // where right meets bottom, the pointing-in corner
    expect(reflex).toBeLessThan(0)
  })

  it('gives each wall a layer that carries where its room-facing face runs', () => {
    const room = { id: 1, x: 0, y: 0, width, height, shape: 'quad', corners: skewed, rotation: 0, walls: { top: true, right: true, bottom: true, left: true } }
    const { defs } = getRoomWallLayout(room, [room])
    defs.forEach((def) => {
      const [layer] = def.layers
      expect(layer).toMatchObject({ s0: 0, s1: def.length })
      expect(layer.i0).toBeCloseTo(def.slant[0], 9)
      expect(layer.i1).toBeCloseTo(def.length - def.slant[1], 9)
    })
  })
})

describe('walls shared with a neighbour (rooms not planned with their neighbours)', () => {
  const t = WALL_THICKNESS
  const base = { rotation: 0, walls: { top: true, right: true, bottom: true, left: true }, doors: [], windows: [] }
  const plain = (id, x, y, width, height, extra = {}) => ({ id, name: `p${id}`, x, y, width, height, shape: 'rect', ...base, ...extra })
  const quad = (id, x, y, width, height, corners, extra = {}) => ({ id, name: `q${id}`, x, y, width, height, shape: 'quad', corners, ...base, ...extra })
  const square = (w, h) => ({ tl: { x: 0, y: 0 }, tr: { x: w, y: 0 }, br: { x: w, y: h }, bl: { x: 0, y: h } })
  const wall = (room, rooms, key) => getRoomWallLayout(room, rooms).defs.find((d) => d.key === key)

  it('builds the whole wall, as one slab, when nothing shares it', () => {
    const lone = quad(1, 0, 0, 6, 6, square(6, 6))
    const layers = wall(lone, [lone], 'left').layers
    expect(layers).toHaveLength(1)
    expect(layers[0]).toMatchObject({ s0: 0, s1: 6, d0: -t / 2, d1: t / 2 })
    expect(layers[0].roomFacing).toBeUndefined()
  })

  it('builds nothing of a wall that a plain room next door already builds for both of them', () => {
    const next = plain(1, 0, 0, 6, 6)
    const mine = quad(2, 6, 0, 5, 6, square(5, 6))
    expect(wall(mine, [next, mine], 'left').layers).toEqual([])
    // its other walls are untouched
    expect(wall(mine, [next, mine], 'right').layers).toHaveLength(1)
    expect(wall(mine, [next, mine], 'top').layers).toHaveLength(1)
  })

  it('builds only its own half of a wall it shares with a room built the same way', () => {
    const a = quad(1, 0, 0, 6, 6, square(6, 6))
    const b = quad(2, 6, 0, 5, 6, square(5, 6))
    const [layer] = wall(b, [a, b], 'left').layers
    expect(layer).toMatchObject({ s0: 0, s1: 6, d0: -t / 2, d1: 0, roomFacing: true })
    expect(layer.d1 - layer.d0).toBeCloseTo(t / 2, 9)
    const [other] = wall(a, [a, b], 'right').layers // and the other room builds the other half
    expect(other).toMatchObject({ d0: -t / 2, d1: 0 })
  })

  it('shares only the stretch that is flush, building the rest whole', () => {
    const plainRoom = plain(1, 0, 0, 6, 4) // beside the first 4 m of the 6 m wall (from y = 0)
    const mine = quad(2, 6, 0, 5, 6, square(5, 6))
    const layers = wall(mine, [plainRoom, mine], 'left').layers
    // the quad's left wall runs from y = 6 up to y = 0: the shared part is the last 4 m of it, so the whole piece is the first 2
    expect(layers).toHaveLength(1)
    expect(layers[0]).toMatchObject({ s0: 0, d1: t / 2 })
    expect(layers[0].s1).toBeCloseTo(2, 9)
  })

  it('cuts the end of a half-built wall to meet the next wall as thick as it is there', () => {
    const a = quad(1, 0, 0, 6, 6, { tl: { x: 0, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 6, y: 6 }, bl: { x: 0, y: 6 } })
    const b = quad(2, 5, 0, 6, 6, { tl: { x: 0, y: 0 }, tr: { x: 6, y: 0 }, br: { x: 6, y: 6 }, bl: { x: 1, y: 6 } })
    const def = wall(b, [a, b], 'left')
    const [layer] = def.layers
    expect(layer.d1).toBe(0)
    // half a thickness of wall here, meeting the whole thickness of the bottom wall at one end and the top wall's at the other
    expect(layer.i0).toBeCloseTo(cornerCut(def.turn[0], t / 2, t, def.length), 9)
    expect(layer.i1).toBeCloseTo(def.length - cornerCut(def.turn[1], t / 2, t, def.length), 9)
  })

  it('stops the walls beside a shared stretch at the neighbour\'s wall, so no notch is left where it ends', () => {
    const next = plain(1, 0, 0, 6, 6)
    const mine = quad(2, 6, 0, 5, 6, square(5, 6))
    // its top wall starts at the corner on the line it shares with the plain room's wall, whose face is half a thickness in
    const top = wall(mine, [next, mine], 'top').layers[0]
    expect(top.i0).toBeCloseTo(t / 2, 9)
    // and its far end, at an ordinary corner, is the usual mitre
    expect(top.i1).toBeCloseTo(5 - t, 9)
    // the same against a room built like this one: the neighbour's half wall is the same half
    const likeMine = quad(1, 0, 0, 6, 6, square(6, 6))
    expect(wall(mine, [likeMine, mine], 'top').layers[0].i0).toBeCloseTo(t / 2, 9)
  })

  it('trims a rotated rectangle\'s side walls by what its top and bottom walls really reach into the corner', () => {
    const turned = plain(1, 0, 0, 4, 4, { rotation: 90 }) // the walls of a turned room: its local top wall is now along x = 4
    const east = plain(2, 4, 0, 3, 4) // beside it, on its right: a plain room, whose wall stands on the line
    const left = wall(turned, [turned, east], 'left') // a side wall, starting at the (shared) top wall's corner
    expect(left.trimStart).toBeCloseTo(t / 2, 9) // not a whole thickness: the plain room's wall already covers half of it
    expect(left.trimEnd).toBeCloseTo(t, 9) // and a whole one where the bottom wall is its own
    expect(left.layers[0].s0).toBeCloseTo(t / 2, 9)
  })

  it('leaves a wall whole when the neighbour\'s wall is switched off, or the neighbour is on another floor', () => {
    const mine = quad(2, 6, 0, 5, 6, square(5, 6))
    const open = plain(1, 0, 0, 6, 6, { walls: { top: true, right: false, bottom: true, left: true } })
    expect(wall(mine, [open, mine], 'left').layers).toHaveLength(1)
    expect(wall(mine, [plain(1, 0, 0, 6, 6, { level: 1 }), mine], 'left').layers).toHaveLength(1)
    expect(wall(mine, [open, mine], 'left').layers[0].d1).toBeCloseTo(t / 2, 9)
  })

  it('works for a rotated room too, taking the half on whichever side of its slab faces in', () => {
    const turned = plain(1, 0, 0, 4, 4, { rotation: 90 }) // its own bottom wall now faces west, along x = 0
    const next = quad(2, -3, 0, 3, 4, square(3, 4)) // its right wall is at x = 0
    const [layer] = wall(turned, [turned, next], 'bottom').layers
    expect(layer.roomFacing).toBe(true)
    expect(layer.d1 - layer.d0).toBeCloseTo(t / 2, 9)
    // the bottom wall's inside is toward -z, so the half it keeps is the near side of that
    expect(layer.d0).toBeCloseTo(0, 9)
    expect(layer.d1).toBeCloseTo(t / 2, 9)
  })
})

describe('cornerCut', () => {
  it('is mitreInset when both walls are as thick as each other', () => {
    ;[Math.PI / 2, Math.PI / 3, 2.4, -Math.PI / 2, -1].forEach((turn) => expect(cornerCut(turn, 0.23, 0.23, 8)).toBeCloseTo(mitreInset(turn, 0.23, 8), 9))
  })

  it('is as thick as the wall it meets at a square corner, whatever this wall\'s own thickness', () => {
    expect(cornerCut(Math.PI / 2, 0.23, 0.115, 5)).toBeCloseTo(0.115, 9)
    expect(cornerCut(Math.PI / 2, 0.115, 0.23, 5)).toBeCloseTo(0.23, 9)
  })

  it('makes the walls\' room-facing faces meet exactly, for any angle and any two thicknesses', () => {
    // wall A runs along +x ending at the origin, room above it (y > 0 is inside); wall B leaves the origin turned by `turn`.
    // A's face is the line y = a. B's face is the line at distance b from B's edge on the inside. They cross at the end of A's face.
    ;[0.9, 1.3, Math.PI / 2, 2.0, -0.7].forEach((turn) => {
      ;[[0.23, 0.23], [0.23, 0.115], [0.115, 0.23]].forEach(([a, b]) => {
        const cut = cornerCut(turn, a, b, 50)
        // A runs from (-50, 0) to (0, 0), with the room on its right-hand side (y positive); B leaves (0, 0) in direction (cos turn, sin turn)
        const face = { x: -cut, y: a } // where A's face ends
        const ex = Math.cos(turn)
        const ey = Math.sin(turn)
        const distanceFromB = ex * face.y - ey * face.x // signed distance of that point from B's edge line, positive on the room's side
        expect(distanceFromB).toBeCloseTo(b, 9)
      })
    })
  })

  it('butts square where the walls hardly turn, however thick each is, and stays bounded at a hair-thin corner', () => {
    expect(cornerCut(0.001, 0.23, 0.115, 5)).toBe(0)
    expect(cornerCut(Math.PI, 0.23, 0.23, 5)).toBeLessThanOrEqual(2.25)
    expect(Number.isFinite(cornerCut(3.1, 0.23, 0.115, 5))).toBe(true)
  })
})

describe('wallsToDraw', () => {
  const wall = (key, layers) => ({ key, layers })
  const built = [{ s0: 0, s1: 5, d0: -0.1, d1: 0.1 }]
  const defs = [wall('top', built), wall('right', []), wall('bottom', built), wall('left', [])]
  const allOn = { top: true, right: true, bottom: true, left: true }

  it('draws the walls that are switched on and have masonry of their own', () => {
    expect(wallsToDraw(defs, allOn, {}).map((d) => d.key)).toEqual(['top', 'bottom'])
    expect(wallsToDraw(defs, { ...allOn, top: false }, {}).map((d) => d.key)).toEqual(['bottom'])
  })

  it('also draws a wall with no masonry of its own when a door, a window or a picture hangs on it', () => {
    expect(wallsToDraw(defs, allOn, { doors: [{ wall: 'right' }] }).map((d) => d.key)).toEqual(['top', 'right', 'bottom'])
    expect(wallsToDraw(defs, allOn, { windows: [{ wall: 'left' }] }).map((d) => d.key)).toEqual(['top', 'bottom', 'left'])
    expect(wallsToDraw(defs, allOn, { pictures: [{ wall: 'right' }, { wall: 'left' }] }).map((d) => d.key)).toEqual(['top', 'right', 'bottom', 'left'])
  })

  it('does not draw a wall that is switched off, whatever hangs on it', () => {
    expect(wallsToDraw(defs, { ...allOn, right: false }, { pictures: [{ wall: 'right' }] }).map((d) => d.key)).toEqual(['top', 'bottom'])
  })

  it('keeps pictures on a shared wall in the real layout: a four-sided room beside a plain one', () => {
    const base = { rotation: 0, walls: allOn, doors: [], windows: [] }
    const plain = { id: 1, x: 0, y: 0, width: 6, height: 6, shape: 'rect', ...base }
    const mine = { id: 2, x: 6, y: 0, width: 5, height: 6, shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 5, y: 6 }, bl: { x: 0, y: 6 } }, ...base }
    const { defs: realDefs } = getRoomWallLayout(mine, [plain, mine])
    expect(wallsToDraw(realDefs, allOn, {}).map((d) => d.key)).not.toContain('left') // the plain room builds the wall between them
    expect(wallsToDraw(realDefs, allOn, { pictures: [{ wall: 'left' }] }).map((d) => d.key)).toContain('left') // but a picture hung on it is still drawn
  })
})

describe('farFaceDepth', () => {
  it('is half the wall for a wall nobody shares', () => {
    expect(farFaceDepth({ pictureDepth: 0.115 }, 2)).toBeCloseTo(0.115, 9)
    expect(farFaceDepth({ pictureDepth: 0.115, shared: [] }, 2)).toBeCloseTo(0.115, 9)
  })

  it('includes the neighbour\'s half where the wall is shared, so a door can hang on the face of the room beyond', () => {
    const def = { pictureDepth: 0.115, shared: [{ s0: 1, s1: 4, planned: true, thickness: 0.2 }] }
    expect(farFaceDepth(def, 2)).toBeCloseTo(0.115 + 0.1, 9)
    expect(farFaceDepth(def, 0.5)).toBeCloseTo(0.115, 9) // off the shared stretch
    expect(farFaceDepth(def, 5)).toBeCloseTo(0.115, 9)
  })

  it('is what the real layout reports for a four-sided room beside a plain one', () => {
    const next = { id: 1, x: 0, y: 0, width: 6, height: 6, shape: 'rect', rotation: 0, walls: { top: true, right: true, bottom: true, left: true } }
    const mine = { id: 2, x: 6, y: 0, width: 5, height: 6, shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 5, y: 6 }, bl: { x: 0, y: 6 } }, rotation: 0, walls: { top: true, right: true, bottom: true, left: true } }
    const left = getRoomWallLayout(mine, [next, mine]).defs.find((d) => d.key === 'left')
    expect(farFaceDepth(left, 3)).toBeCloseTo(WALL_THICKNESS / 2 + WALL_THICKNESS / 2, 9) // across the whole party wall
    expect(faceDepthAt(left.layers, 3, 1)).toBe(0) // while this room's own face is at the middle
  })
})

describe('faceDepthAt', () => {
  const layers = [
    { s0: 0, s1: 2, d0: -0.1, d1: 0.1 },
    { s0: 2, s1: 5, d0: -0.1, d1: 0, roomFacing: true },
  ]

  it('is how far the room-facing surface is from the middle, where each layer is', () => {
    expect(faceDepthAt(layers, 1, 1)).toBeCloseTo(0.1, 9)
    expect(faceDepthAt(layers, 3.5, 1)).toBeCloseTo(0, 9)
    expect(faceDepthAt(layers, 1, -1)).toBeCloseTo(0.1, 9) // the other side, as a depth toward it
  })

  it('is 0 where none of this room\'s wall is built, because a neighbour\'s face is in the middle there', () => {
    expect(faceDepthAt(layers, 8, 1)).toBe(0)
    expect(faceDepthAt([], 1, 1)).toBe(0)
  })
})

describe('faceStretch and pieceFace', () => {
  const layer = { s0: 0, s1: 6, d0: -0.1, d1: 0.1, i0: 0.2, i1: 5.7 }

  it('reports where the room-facing face runs, which is the whole layer when nothing is cut', () => {
    expect(faceStretch(layer)).toEqual([0.2, 5.7])
    expect(faceStretch({ s0: 1, s1: 4, d0: -0.1, d1: 0.1 })).toEqual([1, 4])
  })

  it('slants a piece only at the ends where it reaches the end of the wall', () => {
    expect(pieceFace(layer, 0, 2, 6)[0]).toBeCloseTo(0.2, 9) // the first piece: its start is mitred, its far end is not
    expect(pieceFace(layer, 0, 2, 6)[1]).toBeCloseTo(2, 9)
    expect(pieceFace(layer, 3, 4, 6)).toEqual([3, 4]) // a piece in the middle is square
    expect(pieceFace(layer, 4, 6, 6)[1]).toBeCloseTo(5.7, 9) // the last piece: its end is mitred
  })

  it('narrows a piece too short for its mitre to a point instead of turning it inside out', () => {
    const [from, to] = pieceFace({ ...layer, i0: 0.5, i1: 5.5 }, 0, 0.2, 6)
    expect(to).toBeGreaterThanOrEqual(from)
    expect(from).toBeGreaterThanOrEqual(0)
    expect(to).toBeLessThanOrEqual(0.2 + 1e-9)
  })

  it('lets the face run past the wall where the corner points inward', () => {
    const [from] = pieceFace({ s0: 0, s1: 6, d0: -0.1, d1: 0.1, i0: -0.3, i1: 6.3 }, 0, 2, 6)
    expect(from).toBeCloseTo(-0.3, 9)
  })
})

describe('wallInwardSign', () => {
  it('picks the local-Z side of each rect wall that faces the room center, for every wall key', () => {
    const defs = getRectWallDefs(10, 8)
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]))
    // verified by hand: getRectWallDefs special-cases top/bottom/left/right rotations rather
    // than deriving them from edge direction, so the inward sign isn't the same for every key
    expect(wallInwardSign(byKey.top.position, byKey.top.rotation[1])).toBe(1)
    expect(wallInwardSign(byKey.bottom.position, byKey.bottom.rotation[1])).toBe(-1)
    expect(wallInwardSign(byKey.left.position, byKey.left.rotation[1])).toBe(-1)
    expect(wallInwardSign(byKey.right.position, byKey.right.rotation[1])).toBe(1)
  })

  it('agrees for the equivalent edge-based L-shape walls (no notch, so effectively a plain rect)', () => {
    // built via the general edge-direction rotation formula instead of getRectWallDefs' special
    // case — a consistently-wound polygon should put every edge's inward side at the same sign
    const defs = getLWallDefs(10, 8, 0, 0)
    const byKey = Object.fromEntries(defs.map((d) => [d.key, d]))
    expect(wallInwardSign(byKey.top.position, byKey.top.rotation[1])).toBe(1)
    expect(wallInwardSign(byKey.bottom.position, byKey.bottom.rotation[1])).toBe(1)
    expect(wallInwardSign(byKey.left.position, byKey.left.rotation[1])).toBe(1)
    expect(wallInwardSign(byKey.right.position, byKey.right.rotation[1])).toBe(1)
  })
})
