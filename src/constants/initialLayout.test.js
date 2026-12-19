import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from './initialLayout'
import { getWallKeys } from './lshape'
import { getBoundaryWallLength } from '../utils/boundaryWallGeometry'
import { buildWalkSegments, getSpawnPoint, getSpawnYaw, resolveCollisions } from '../utils/walkGeometry'
import { METERS_PER_FOOT } from '../utils/units'

const ft = (feet) => feet * METERS_PER_FOOT

const byName = (name) => INITIAL_ROOMS.find((r) => r.name === name)

// an L room is its bounding box minus the notch in its top-right corner — as two plain rects
function footprint(room) {
  if (room.shape !== 'L') return [{ x: room.x, y: room.y, w: room.width, h: room.height }]
  return [
    { x: room.x, y: room.y, w: room.width - room.notchWidth, h: room.height },
    { x: room.x + room.width - room.notchWidth, y: room.y + room.notchHeight, w: room.notchWidth, h: room.height - room.notchHeight },
  ]
}

function overlapArea(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return w > 1e-6 && h > 1e-6 ? w * h : 0
}

describe('INITIAL_ROOMS', () => {
  it('has unique room ids and furniture ids', () => {
    const roomIds = INITIAL_ROOMS.map((r) => r.id)
    expect(new Set(roomIds).size).toBe(roomIds.length)
    const furnitureIds = INITIAL_ROOMS.flatMap((r) => r.furniture.map((f) => f.id))
    expect(new Set(furnitureIds).size).toBe(furnitureIds.length)
  })

  it('has no two rooms overlapping', () => {
    INITIAL_ROOMS.forEach((a, i) => {
      INITIAL_ROOMS.slice(i + 1).forEach((b) => {
        const area = footprint(a).reduce((sum, pa) => sum + footprint(b).reduce((s, pb) => s + overlapArea(pa, pb), 0), 0)
        expect(area, `${a.name} overlaps ${b.name}`).toBe(0)
      })
    })
  })

  it("covers the whole plan (43'3\" x 26') with no gaps between rooms", () => {
    const covered = INITIAL_ROOMS.reduce((sum, room) => sum + footprint(room).reduce((s, p) => s + p.w * p.h, 0), 0)
    expect(covered).toBeCloseTo(ft(43.25) * ft(26), 3)
  })

  it("matches the plan's printed widths", () => {
    const widthFt = (name) => byName(name).width / METERS_PER_FOOT
    expect(widthFt('Living Room')).toBeCloseTo(17) // 17'0"
    expect(widthFt('Deck')).toBeCloseTo(3.75) // 3'9"
    expect(widthFt('Bedroom 2')).toBeCloseTo(12) // 12'0"
    expect(widthFt('Bedroom 3')).toBeCloseTo(12) // 12'0"
    expect(widthFt('Toilet 2')).toBeCloseTo(8.25) // 8'3"
    expect(widthFt('Wash')).toBeCloseTo(10) // 10'0"
    expect(widthFt('Kitchen Dining')).toBeCloseTo(15.25) // 15'3"
    expect(widthFt('Toilet 1')).toBeCloseTo(5) // 5'0"
    expect(byName('Bedroom 1').width / METERS_PER_FOOT - byName('Bedroom 1').notchWidth / METERS_PER_FOOT).toBeCloseTo(11) // 11'0"
  })

  it('keeps every room at least 1m in each direction (the editor minimum)', () => {
    INITIAL_ROOMS.forEach((room) => {
      expect(room.width, room.name).toBeGreaterThanOrEqual(1)
      expect(room.height, room.name).toBeGreaterThanOrEqual(1)
    })
  })

  it('puts every door and window on a wall that exists, and fits it inside the wall', () => {
    INITIAL_ROOMS.forEach((room) => {
      const validKeys = getWallKeys(room)
      ;[...room.doors, ...room.windows].forEach((opening) => {
        expect(validKeys, `${room.name}: ${opening.id}`).toContain(opening.wall)
        expect(room.walls[opening.wall], `${room.name}: ${opening.id} is on a missing wall`).toBe(true)
        const length = getBoundaryWallLength(room, opening.wall)
        const start = opening.offset * length - opening.width / 2
        const end = opening.offset * length + opening.width / 2
        expect(start, `${room.name}: ${opening.id}`).toBeGreaterThanOrEqual(-1e-6)
        expect(end, `${room.name}: ${opening.id}`).toBeLessThanOrEqual(length + 1e-6)
      })
    })
  })

  it('does not stack two openings on top of each other on the same wall', () => {
    INITIAL_ROOMS.forEach((room) => {
      const byWall = {}
      ;[...room.doors, ...room.windows].forEach((o) => (byWall[o.wall] ??= []).push(o))
      Object.entries(byWall).forEach(([wall, openings]) => {
        const length = getBoundaryWallLength(room, wall)
        const spans = openings.map((o) => [o.offset * length - o.width / 2, o.offset * length + o.width / 2]).sort((a, b) => a[0] - b[0])
        spans.slice(1).forEach(([start], i) => expect(start, `${room.name} ${wall} wall`).toBeGreaterThanOrEqual(spans[i][1] - 1e-6))
      })
    })
  })

  it('lines a shared doorway up in both rooms, with the same width', () => {
    const seen = new Map()
    INITIAL_ROOMS.forEach((room) => {
      room.doors.forEach((d) => {
        // where the doorway's center sits along the shared wall, in plan coordinates
        const along = d.wall === 'top' || d.wall === 'bottom' ? room.x + d.offset * room.width : room.y + d.offset * room.height
        if (seen.has(d.id)) {
          const other = seen.get(d.id)
          expect(along, d.id).toBeCloseTo(other.along, 1)
          expect(d.width, d.id).toBe(other.width)
        } else {
          seen.set(d.id, { along, width: d.width })
        }
      })
    })
    expect([...seen.keys()]).toEqual(expect.arrayContaining(['door-wash-kitchen', 'door-store-kitchen', 'door-b2-toilet2']))
  })

  it('keeps furniture inside its room', () => {
    INITIAL_ROOMS.forEach((room) => {
      room.furniture.forEach((f) => {
        expect(f.x, `${room.name}: ${f.id}`).toBeGreaterThanOrEqual(0)
        expect(f.y, `${room.name}: ${f.id}`).toBeGreaterThanOrEqual(0)
        expect(f.x + f.width, `${room.name}: ${f.id}`).toBeLessThanOrEqual(room.width + 1e-6)
        expect(f.y + f.depth, `${room.name}: ${f.id}`).toBeLessThanOrEqual(room.height + 1e-6)
      })
    })
  })

  it('names the rooms after the plan', () => {
    expect(INITIAL_ROOMS.map((r) => r.name)).toEqual(
      expect.arrayContaining(['Bedroom 1', 'Bedroom 2', 'Bedroom 3', 'Living Room', 'Kitchen Dining', 'Toilet 1', 'Toilet 2', 'Co. Toilet 3', 'Wash', 'Store', 'Duct', 'Deck'])
    )
  })
})

// walks a player in a straight line the way the first-person controller does and reports where they stop
function walk(from, to) {
  const segments = buildWalkSegments(INITIAL_ROOMS)
  const total = Math.hypot(to.x - from.x, to.z - from.z)
  const steps = Math.ceil(total / 0.05)
  let pos = { ...from }
  for (let i = 0; i < steps; i++) {
    pos = resolveCollisions({ x: pos.x + ((to.x - from.x) / steps), z: pos.z + ((to.z - from.z) / steps) }, segments)
  }
  return pos
}

describe('walking through the starting house', () => {
  // each case starts in the middle of a doorway's approach and heads straight through it (feet)
  const doorways = [
    ['the front door from outside', [16.3, 29.5], [16.3, 23]],
    ['Bedroom 1 into the living room', [14.4, 10], [14.4, 18]],
    ['Bedroom 1 into Toilet 1', [12.55, 11], [12.55, 5]],
    ['the kitchen into the wash area', [24.4, 8], [24.4, 2]],
    ['the kitchen into the store', [27.575, 8], [27.575, 2]],
    ['Bedroom 2 into the passage', [33.3, 10.5], [33.3, 15]],
    ['Bedroom 2 into Toilet 2', [36.5, 10.5], [36.5, 15]],
    ['the dining area into Bedroom 3', [28.5, 18.3], [33, 18.3]],
    ['the dining area into Co. Toilet 3', [29.6, 19.5], [29.6, 24]],
    ['the living room onto the deck', [6, 19.3], [1.5, 19.3]],
  ].map(([label, from, to]) => [label, { x: ft(from[0]), z: ft(from[1]) }, { x: ft(to[0]), z: ft(to[1]) }])

  doorways.forEach(([label, from, to]) => {
    it(`can walk through ${label}`, () => {
      const end = walk(from, to)
      expect(end.x).toBeCloseTo(to.x, 1)
      expect(end.z).toBeCloseTo(to.z, 1)
    })
  })

  it('is stopped by the solid wall next to the Bedroom 1 door', () => {
    const end = walk({ x: ft(6), z: ft(15) }, { x: ft(6), z: ft(8) })
    expect(end.z).toBeGreaterThan(ft(12.75)) // Bedroom 1's bottom wall
  })

  it('is stopped by the outer wall beside the front door', () => {
    const end = walk({ x: ft(8), z: ft(29.5) }, { x: ft(8), z: ft(22) })
    expect(end.z).toBeGreaterThan(ft(26)) // the plan's bottom wall
  })

  it('can walk from the kitchen straight down into the dining area (no wall between them)', () => {
    const end = walk({ x: ft(21.5), z: ft(10.5) }, { x: ft(21.5), z: ft(19) })
    expect(end.z).toBeCloseTo(ft(19), 1)
  })

  it('cannot squeeze between the dining chairs and the toilet wall (the gap is narrower than a person)', () => {
    const end = walk({ x: ft(17), z: ft(20.6) }, { x: ft(28), z: ft(20.6) })
    expect(end.x).toBeLessThan(ft(24))
  })

  it('is stopped by the dining table when walking straight at it', () => {
    const end = walk({ x: ft(17), z: ft(16.9) }, { x: ft(28), z: ft(16.9) })
    expect(end.x).toBeLessThan(ft(22.85)) // the dining table's left edge
  })

  it('starts the Bedroom 1 spawn point clear of its furniture', () => {
    const room = byName('Bedroom 1')
    const segments = buildWalkSegments(INITIAL_ROOMS)
    const center = { x: room.x + room.width / 2, z: room.y + room.height / 2 }
    const settled = resolveCollisions(center, segments)
    expect(resolveCollisions(settled, segments)).toEqual(settled)
  })
})

describe('floor finishes', () => {
  it('gives every sample room a finish that suits it, with tiles in the wet rooms and wood in the living areas', () => {
    const finish = (name) => INITIAL_ROOMS.find((r) => r.name === name).floorMaterial
    expect(INITIAL_ROOMS.every((r) => ['wood', 'tile', 'carpet'].includes(r.floorMaterial))).toBe(true)
    expect(finish('Toilet 1')).toBe('tile')
    expect(finish('Kitchen Dining')).toBe('tile')
    expect(finish('Living Room')).toBe('wood')
  })
})

describe('where a walkthrough starts', () => {
  it('faces along the length of the living room, not at the nearest wall', () => {
    const segments = buildWalkSegments(INITIAL_ROOMS)
    const living = INITIAL_ROOMS.find((r) => r.name === 'Living Room')
    const yaw = getSpawnYaw(getSpawnPoint(INITIAL_ROOMS, living.id, segments), segments)
    expect(Math.abs(Math.sin(yaw))).toBeGreaterThan(0.95) // facing east or west: the room is longer than it is deep
  })
})
