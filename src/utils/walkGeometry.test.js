import { describe, expect, it } from 'vitest'
import { PLAYER_RADIUS, buildLevelSegments, buildWalkSegments, doorHinges, doorSpots, getSpawnPoint, getSpawnYaw, resolveCollisions, withHinges } from './walkGeometry'

function makeRoom(overrides = {}) {
  return {
    id: 1,
    x: 0,
    y: 0,
    width: 10,
    height: 8,
    rotation: 0,
    walls: { top: true, bottom: true, left: true, right: true },
    doors: [],
    windows: [],
    interiorWalls: [],
    furniture: [],
    ...overrides,
  }
}

// walks a player from `start` toward `dir` in small steps, the way the per-frame controller does
function walk(rooms, start, dir, steps = 200, stepSize = 0.05) {
  const segments = buildWalkSegments(rooms)
  let pos = { ...start }
  for (let i = 0; i < steps; i++) {
    pos = resolveCollisions({ x: pos.x + dir.x * stepSize, z: pos.z + dir.z * stepSize }, segments)
  }
  return pos
}

describe('buildWalkSegments', () => {
  it('makes one segment per wall of a plain room with no doors', () => {
    expect(buildWalkSegments([makeRoom()])).toHaveLength(4)
  })

  it('skips walls that are switched off', () => {
    const room = makeRoom({ walls: { top: true, bottom: false, left: false, right: false } })
    expect(buildWalkSegments([room])).toHaveLength(1)
  })

  it('splits a wall into two stretches around a door, and adds the open door itself', () => {
    const room = makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] })
    // 3 plain walls + the right wall in two stretches + the door leaf
    expect(buildWalkSegments([room])).toHaveLength(4 + 2 + 1 - 1)
  })

  it('stands the door leaf open square to its wall, reaching into the room by the width of the door', () => {
    const room = makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] })
    const leaf = buildWalkSegments([room]).find((s) => s.r === 0.02)
    expect(Math.hypot(leaf.bx - leaf.ax, leaf.bz - leaf.az)).toBeCloseTo(0.9 - 0.02, 3)
    expect(leaf.az).toBeCloseTo(leaf.bz, 6) // the right wall runs up and down, so the open leaf runs straight across the room
    expect(leaf.bx).toBeLessThan(leaf.ax) // from the wall toward the room's inside (left of the right wall)
  })

  it('swings a door set to open the other way out of the room, hung on the outer face of the wall', () => {
    const room = makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9, flip: true }] })
    const leaf = buildWalkSegments([room]).find((s) => s.r === 0.02)
    expect(leaf.bx).toBeGreaterThan(leaf.ax) // out through the right-hand wall, away from the room's inside
    expect(Math.hypot(leaf.bx - leaf.ax, leaf.bz - leaf.az)).toBeCloseTo(0.9 - 0.02, 3)
    expect(leaf.ax).toBeGreaterThan(room.width) // the hinge is on the outer face, beyond the room's outline
  })

  it('has no leaf for an open doorway, though the wall is still cut for it', () => {
    const room = makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 1.2, preset: 'open' }] })
    const segments = buildWalkSegments([room])
    expect(segments.filter((s) => s.r === 0.02)).toHaveLength(0)
    expect(segments).toHaveLength(4 + 2 - 1) // the right wall still runs in two stretches, with the gap between them
    const doorwayMiddle = { x: room.width, z: room.height / 2 }
    expect(resolveCollisions(doorwayMiddle, segments)).toEqual(doorwayMiddle)
  })

  it('has one leaf for a doorway two rooms share, not two', () => {
    const a = makeRoom({ id: 1, x: 0, doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] })
    const b = makeRoom({ id: 2, x: a.width, doors: [{ id: 'd', wall: 'left', offset: 0.5, width: 0.9 }] })
    expect(buildWalkSegments([a, b]).filter((s) => s.r === 0.02)).toHaveLength(1)
  })

  it('leaves the middle of the doorway clear for the player to walk through', () => {
    const room = makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] })
    const segments = buildWalkSegments([room])
    const doorwayMiddle = { x: room.width, z: room.height / 2 }
    expect(resolveCollisions(doorwayMiddle, segments)).toEqual(doorwayMiddle)
  })

  describe('a door in an interior wall', () => {
    const wallWithDoor = (x1, y1, x2, y2) => makeRoom({ interiorWalls: [{ id: 'w', x1, y1, x2, y2, thickness: 0.115, doors: [{ id: 'd', wall: 'w', offset: 0.5, width: 1 }] }] })
    const leafOf = (room) => buildWalkSegments([room]).find((s) => s.r === 0.02)

    it('has an open leaf, hinged at the start of the opening and square to the wall', () => {
      const leaf = leafOf(wallWithDoor(2, 4, 8, 4)) // the wall runs east; the opening is x 4.5-5.5
      expect(leaf.ax).toBeCloseTo(4.52, 6) // 2 cm in from the opening's edge
      expect(leaf.bx).toBeCloseTo(4.52, 6) // square to the wall
      expect(leaf.az).toBeCloseTo(4 + 0.115 / 2, 6) // on the wall's face
      expect(Math.hypot(leaf.bx - leaf.ax, leaf.bz - leaf.az)).toBeCloseTo(1 - 0.02, 6)
    })

    it('swings to the wall\'s left-hand side as drawn (where the plan puts the door), so a wall drawn the other way swings the other way', () => {
      expect(leafOf(wallWithDoor(2, 4, 8, 4)).bz).toBeGreaterThan(4) // running east, the left-hand side on the plan is down the page
      const back = leafOf(wallWithDoor(8, 4, 2, 4))
      expect(back.bz).toBeLessThan(4) // running west, it is up the page
      expect(back.ax).toBeCloseTo(5.48, 6) // and the hinge is at the other end of the opening
    })

    it('is something to bump into, but leaves the doorway clear', () => {
      const room = wallWithDoor(2, 4, 8, 4)
      const segments = buildWalkSegments([room])
      expect(resolveCollisions({ x: 4.52, z: 5.1 }, segments).z).toBeGreaterThan(5.1) // pushed out of the open leaf
      const doorway = { x: 5.1, z: 4 }
      expect(resolveCollisions(doorway, segments)).toEqual(doorway)
    })

    it('swings to the other side when the door opens the other way', () => {
      const flipped = wallWithDoor(2, 4, 8, 4)
      flipped.interiorWalls[0].doors[0].flip = true
      const leaf = leafOf(flipped)
      expect(leaf.bz).toBeLessThan(4) // running east, the usual side is down the page; now it is up
      expect(leaf.ax).toBeCloseTo(4.52, 6)
      expect(leaf.az).toBeCloseTo(4 - 0.115 / 2, 6)
    })

    it('has no leaf for a wall with no doors', () => {
      expect(leafOf(makeRoom({ interiorWalls: [{ id: 'w', x1: 2, y1: 4, x2: 8, y2: 4, thickness: 0.115, doors: [] }] }))).toBeUndefined()
    })
  })

  describe('walls shared with a neighbour', () => {
    const square = (w, h) => ({ tl: { x: 0, y: 0 }, tr: { x: w, y: 0 }, br: { x: w, y: h }, bl: { x: 0, y: h } })
    const quad = makeRoom({ id: 2, x: 6, y: 0, width: 5, height: 6, shape: 'quad', corners: square(5, 6) })
    const plain = makeRoom({ id: 1, x: 0, y: 0, width: 6, height: 6 })

    it('is not blocked twice: a four-sided room leaves out the wall a plain room already builds', () => {
      const segments = buildWalkSegments([plain, quad])
      // the plain room's right wall is a segment on x = 6; the quad's own (it would lie on x = 6.115) is not there
      expect(segments.filter((s) => Math.abs(s.ax - 6) < 1e-6 && Math.abs(s.bx - 6) < 1e-6)).toHaveLength(1)
      expect(segments.filter((s) => Math.abs(s.ax - 6.115) < 1e-3 && Math.abs(s.bx - 6.115) < 1e-3)).toHaveLength(0)
    })

    it('still has all four walls when the rooms are apart', () => {
      expect(buildWalkSegments([{ ...plain, x: -20 }, quad])).toHaveLength(4 + 4)
    })

    it('lets someone in the four-sided room walk right up to the wall the plain room builds, and no closer', () => {
      const segments = buildWalkSegments([plain, quad])
      const pushed = resolveCollisions({ x: 6.1, z: 3 }, segments)
      expect(pushed.x).toBeGreaterThan(6.1)
      expect(pushed.x).toBeLessThan(6.5) // not held back by an invisible second wall
    })
  })

  it('adds 4 edges per furniture item and 1+ per interior wall', () => {
    const room = makeRoom({
      furniture: [{ id: 'f', x: 1, y: 1, width: 1, depth: 1, rotation: 0 }],
      interiorWalls: [{ id: 'w', x1: 2, y1: 4, x2: 8, y2: 4, thickness: 0.115, doors: [] }],
    })
    expect(buildWalkSegments([room])).toHaveLength(4 + 4 + 1)
  })
})

describe('resolveCollisions', () => {
  it('leaves a point in open space alone', () => {
    const segments = [{ ax: 0, az: 0, bx: 10, bz: 0, r: 0.1 }]
    expect(resolveCollisions({ x: 5, z: 5 }, segments)).toEqual({ x: 5, z: 5 })
  })

  it('pushes a point that overlaps a wall back out to radius + half thickness', () => {
    const segments = [{ ax: 0, az: 0, bx: 10, bz: 0, r: 0.1 }]
    const out = resolveCollisions({ x: 5, z: 0.1 }, segments)
    expect(out.x).toBeCloseTo(5)
    expect(out.z).toBeCloseTo(PLAYER_RADIUS + 0.1)
  })

  it('handles a point exactly on the segment without producing NaN', () => {
    const segments = [{ ax: 0, az: 0, bx: 10, bz: 0, r: 0.1 }]
    const out = resolveCollisions({ x: 5, z: 0 }, segments)
    expect(Number.isFinite(out.x) && Number.isFinite(out.z)).toBe(true)
    expect(Math.abs(out.z)).toBeCloseTo(PLAYER_RADIUS + 0.1)
  })

  it('slides along a wall instead of sticking when moving diagonally into it', () => {
    const segments = [{ ax: 0, az: 0, bx: 10, bz: 0, r: 0.1 }]
    const out = resolveCollisions({ x: 6, z: 0.1 }, segments)
    expect(out.x).toBeCloseTo(6) // kept its sideways progress
  })
})

describe('walking through rooms', () => {
  it('cannot leave a closed room in any direction', () => {
    const rooms = [makeRoom()]
    const start = { x: 5, z: 4 }
    const directions = [
      { x: 1, z: 0 },
      { x: -1, z: 0 },
      { x: 0, z: 1 },
      { x: 0, z: -1 },
      { x: 1, z: 1 },
    ]
    directions.forEach((dir) => {
      const end = walk(rooms, start, dir)
      expect(end.x).toBeGreaterThan(0)
      expect(end.x).toBeLessThan(10)
      expect(end.z).toBeGreaterThan(0)
      expect(end.z).toBeLessThan(8)
    })
  })

  it('can walk out through a door', () => {
    const room = makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] })
    const end = walk([room], { x: 5, z: 4 }, { x: 1, z: 0 })
    expect(end.x).toBeGreaterThan(10.5)
  })

  it('cannot walk through a window', () => {
    const room = makeRoom({ windows: [{ id: 'w', wall: 'right', offset: 0.5, width: 1.2, height: 1.2 }] })
    const end = walk([room], { x: 5, z: 4 }, { x: 1, z: 0 })
    expect(end.x).toBeLessThan(10)
  })

  it('can walk between two rooms through a shared doorway', () => {
    const living = makeRoom({ id: 1, doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] })
    const bedroom = makeRoom({ id: 2, x: 10, doors: [{ id: 'd', wall: 'left', offset: 0.5, width: 0.9 }] })
    const end = walk([living, bedroom], { x: 5, z: 4 }, { x: 1, z: 0 })
    expect(end.x).toBeGreaterThan(10.5)
    expect(end.x).toBeLessThan(20)
  })

  it('is stopped by furniture', () => {
    const room = makeRoom({ furniture: [{ id: 'f', x: 6, y: 3, width: 1, depth: 2, rotation: 0 }] })
    const end = walk([room], { x: 2, z: 4 }, { x: 1, z: 0 })
    expect(end.x).toBeLessThan(6) // the furniture's left edge
  })

  it('is not stopped by a ceiling fan or a light overhead, a curtain or an AC on the wall: you walk under and past them', () => {
    ;['ceiling-fan', 'ceiling-light', 'pendant-light', 'curtain', 'split-ac', 'geyser', 'chimney'].forEach((type) => {
      const room = makeRoom({ furniture: [{ id: 'f', type, x: 4, y: 2, width: 3, depth: 4, rotation: 0 }] })
      expect(buildWalkSegments([room])).toHaveLength(4)
      expect(walk([room], { x: 2, z: 4 }, { x: 1, z: 0 }).x).toBeGreaterThan(7)
    })
  })

  it('is still stopped by a washing machine, a pooja unit, a fridge and a piece of a kind this version does not know', () => {
    ;['washing-machine', 'pooja-unit', 'fridge', 'hoverboard'].forEach((type) => {
      const room = makeRoom({ furniture: [{ id: 'f', type, x: 6, y: 3, width: 1, depth: 2, rotation: 0 }] })
      expect(walk([room], { x: 2, z: 4 }, { x: 1, z: 0 }).x).toBeLessThan(6)
    })
  })

  it('is stopped by an interior wall', () => {
    const room = makeRoom({ interiorWalls: [{ id: 'w', x1: 5, y1: 0, x2: 5, y2: 8, thickness: 0.115, doors: [] }] })
    const end = walk([room], { x: 2, z: 4 }, { x: 1, z: 0 })
    expect(end.x).toBeLessThan(5)
  })

  it('still contains the player in a rotated room', () => {
    const room = makeRoom({ rotation: 90 })
    const start = { x: 5, z: 4 }
    ;[
      { x: 1, z: 0 },
      { x: -1, z: 0 },
      { x: 0, z: 1 },
      { x: 0, z: -1 },
    ].forEach((dir) => {
      const end = walk([room], start, dir)
      // a 90° turn swaps the 10x8 footprint around the room's center (5, 4): x now spans 1..9, z spans -1..9
      expect(end.x).toBeGreaterThan(1)
      expect(end.x).toBeLessThan(9)
      expect(end.z).toBeGreaterThan(-1)
      expect(end.z).toBeLessThan(9)
    })
  })
})

describe('getSpawnPoint', () => {
  it("starts in the middle of the selected room", () => {
    const rooms = [makeRoom({ id: 1 }), makeRoom({ id: 2, x: 12 })]
    const spawn = getSpawnPoint(rooms, 2, buildWalkSegments(rooms))
    expect(spawn.x).toBeCloseTo(17)
    expect(spawn.z).toBeCloseTo(4)
  })

  it('falls back to the first room when nothing is selected', () => {
    const rooms = [makeRoom({ id: 1 }), makeRoom({ id: 2, x: 12 })]
    const spawn = getSpawnPoint(rooms, null, buildWalkSegments(rooms))
    expect(spawn.x).toBeCloseTo(5)
  })

  it('is nudged clear of furniture standing at the room center', () => {
    const rooms = [makeRoom({ furniture: [{ id: 'f', x: 4.5, y: 3.5, width: 1, depth: 1, rotation: 0 }] })]
    const segments = buildWalkSegments(rooms)
    const spawn = getSpawnPoint(rooms, 1, segments)
    expect(resolveCollisions(spawn, segments)).toEqual(spawn)
  })

  it('returns the origin when there are no rooms', () => {
    expect(getSpawnPoint([], null, [])).toEqual({ x: 0, z: 0 })
  })
})

describe('getSpawnYaw', () => {
  // the four walls of a box, as the walkthrough sees them: thin segments with a little thickness
  const box = (x0, z0, x1, z1) => [
    { ax: x0, az: z0, bx: x1, bz: z0, r: 0.1 },
    { ax: x1, az: z0, bx: x1, bz: z1, r: 0.1 },
    { ax: x1, az: z1, bx: x0, bz: z1, r: 0.1 },
    { ax: x0, az: z1, bx: x0, bz: z0, r: 0.1 },
  ]
  const facing = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) })

  it('faces along the long way of a long room', () => {
    const yaw = getSpawnYaw({ x: 5, z: 1.5 }, box(0, 0, 10, 3))
    const dir = facing(yaw)
    expect(Math.abs(dir.x)).toBeGreaterThan(0.95) // along x, not toward the near walls
    expect(Math.abs(dir.z)).toBeLessThan(0.3)
  })

  it('prefers looking out through a doorway to looking at a wall', () => {
    // a small square room with a doorway in its far (+x) wall, and a long corridor beyond
    const room = [
      { ax: 0, az: 0, bx: 4, bz: 0, r: 0.1 },
      { ax: 0, az: 4, bx: 4, bz: 4, r: 0.1 },
      { ax: 0, az: 0, bx: 0, bz: 4, r: 0.1 },
      { ax: 4, az: 0, bx: 4, bz: 1.2, r: 0.1 }, // the +x wall, with a gap between z 1.2 and 2.8
      { ax: 4, az: 2.8, bx: 4, bz: 4, r: 0.1 },
    ]
    const dir = facing(getSpawnYaw({ x: 1.5, z: 2 }, room))
    expect(dir.x).toBeGreaterThan(0.9) // toward +x, through the gap
  })

  it('defaults to straight ahead when there is nothing to see', () => {
    expect(getSpawnYaw({ x: 0, z: 0 }, [])).toBe(0)
  })

  it('always gives a yaw in the turning range', () => {
    const yaw = getSpawnYaw({ x: 5, z: 1.5 }, box(0, 0, 10, 3))
    expect(yaw).toBeGreaterThanOrEqual(-Math.PI)
    expect(yaw).toBeLessThanOrEqual(Math.PI)
  })
})

describe('buildWalkSegments: floors', () => {
  const downstairs = makeRoom({ id: 1 })
  const upstairs = makeRoom({ id: 2, level: 1, x: 30 })

  it('with no floor named, includes every floor', () => {
    expect(buildWalkSegments([downstairs, upstairs])).toHaveLength(8)
  })

  it('only includes what is on the floor being walked', () => {
    expect(buildWalkSegments([downstairs, upstairs], 0)).toHaveLength(4)
    expect(buildWalkSegments([downstairs, upstairs], 1)).toHaveLength(4)
    expect(buildWalkSegments([downstairs, upstairs], 2)).toHaveLength(0)
  })
})

describe('where a door is hinged', () => {
  // a 10 x 8 room; `at` is how far from the wall's start the doorway's start is, `from` which wall
  const LENGTH = { top: 10, bottom: 10, left: 8, right: 8 }
  const doorNear = (wall, startOfOpening, width = 0.9) => ({ id: `${wall}-${startOfOpening}`, wall, offset: (startOfOpening + width / 2) / LENGTH[wall], width })
  const walls = ['top', 'bottom', 'left', 'right']

  // the smallest gap between the open leaf and any wall that runs the way it does (the walls it could be lying in or against)
  const gapToSideWalls = (rooms) => {
    const all = buildWalkSegments(rooms)
    const leaf = all.find((seg) => seg.r === 0.02)
    const others = buildWalkSegments(rooms.map((r) => ({ ...r, doors: [] }))).filter((seg) => seg.r !== 0.02) // (everything but door leaves)
    const dx = leaf.bx - leaf.ax
    const dz = leaf.bz - leaf.az
    const long = Math.hypot(dx, dz)
    let least = Infinity
    others.forEach((wall) => {
      const wx = wall.bx - wall.ax
      const wz = wall.bz - wall.az
      const wl = Math.hypot(wx, wz)
      if (Math.abs((dx * wz - dz * wx) / (long * wl)) > 0.02) return // only the walls that run the way the leaf does
      for (let t = 0; t <= 1; t += 0.1) {
        const px = leaf.ax + dx * t
        const pz = leaf.az + dz * t
        const along = Math.max(0, Math.min(1, ((px - wall.ax) * wx + (pz - wall.az) * wz) / (wl * wl)))
        least = Math.min(least, Math.hypot(px - (wall.ax + wx * along), pz - (wall.az + wz * along)) - wall.r - leaf.r)
      }
    })
    return least
  }

  it.each(walls.flatMap((wall) => [[wall, 0.05], [wall, LENGTH[wall] - 0.95]]))('stands an open door in the %s wall clear of the wall beside it (doorway starting %s m along)', (wall, start) => {
    const room = makeRoom({ doors: [doorNear(wall, start)] })
    expect(gapToSideWalls([room])).toBeGreaterThan(0.005)
  })

  it('moves the hinge in from a blocked end, so the open leaf rests against the wall instead of in it', () => {
    const room = makeRoom({ doors: [doorNear('top', 0.05)] })
    const hinge = doorHinges([room])[room.doors[0].id]
    expect(hinge.end).toBe(false)
    expect(hinge.inset).toBeGreaterThan(0.05)
    expect(hinge.inset).toBeLessThanOrEqual(0.2)
    const gap = gapToSideWalls([room])
    expect(gap).toBeGreaterThan(0.005) // not in the wall...
    expect(gap).toBeLessThan(0.05) // ...but right up against it, not standing off in the room
  })

  it('makes the leaf as much shorter as its hinge is moved in', () => {
    const room = makeRoom({ doors: [doorNear('top', 0.05)] })
    const { inset } = doorHinges([room])[room.doors[0].id]
    const leaf = buildWalkSegments([room]).find((seg) => seg.r === 0.02)
    expect(Math.hypot(leaf.bx - leaf.ax, leaf.bz - leaf.az)).toBeCloseTo(0.9 - 0.02 - inset, 6)
  })

  it('leaves a door whose start is clear, wherever it is on the wall, hung where it always was', () => {
    expect(doorHinges([makeRoom({ doors: [doorNear('top', 4.5)] })])).toEqual({})
    expect(doorHinges([makeRoom({ doors: [doorNear('top', 10 - 0.95)] })])).toEqual({}) // the far end is against the wall: the start end is the clear one
    expect(doorHinges([makeRoom({ doors: [doorNear('top', 1)] })])).toEqual({})
  })

  it('hinges a door at its other end when the hinge would have to move in too far (a very thick wall beside it)', () => {
    const room = makeRoom({ wallThickness: 0.6, doors: [doorNear('top', 0.05)] })
    const hinge = doorHinges([room])[room.doors[0].id]
    expect(hinge.end).toBe(true)
    expect(gapToSideWalls([room])).toBeGreaterThan(0.005)
    const leaf = buildWalkSegments([room]).find((seg) => seg.r === 0.02)
    expect(leaf.ax).toBeCloseTo(0.05 + 0.9 - 0.02 - hinge.inset, 6) // at the far end of the doorway, 2 cm in
  })

  it('does the same for a door in an interior wall that runs into a room wall', () => {
    // a wall down the middle of the room, from the top wall to the bottom one, with a doorway starting 5 cm below the top wall
    const room = makeRoom({ interiorWalls: [{ id: 'w', x1: 5, y1: 0, x2: 5, y2: 8, thickness: 0.115, doors: [{ id: 'wd', offset: (0.05 + 0.45) / 8, width: 0.9 }] }] })
    expect(doorHinges([room]).wd.inset).toBeGreaterThan(0)
    expect(gapToSideWalls([room])).toBeGreaterThan(0.005)
  })

  it('works out the door of a shared doorway once', () => {
    const a = makeRoom({ id: 1, x: 0, doors: [{ ...doorNear('right', 0.05), id: 'd' }] })
    const b = makeRoom({ id: 2, x: a.width, doors: [{ ...doorNear('left', 0.05), id: 'd' }] })
    expect(buildWalkSegments([a, b]).filter((seg) => seg.r === 0.02)).toHaveLength(1)
    expect(Object.keys(doorHinges([a, b])).filter((id) => id === 'd').length).toBeLessThanOrEqual(1)
  })

  it('gives the same answer for the same rooms, without working it out again', () => {
    const rooms = [makeRoom({ doors: [doorNear('top', 0.05)] })]
    expect(doorHinges(rooms)).toBe(doorHinges(rooms))
  })

  it('marks only the doors that are not hung as usual', () => {
    const hinge = { end: false, inset: 0.05 }
    expect(withHinges([{ id: 'a' }, { id: 'b' }], { b: hinge })).toEqual([{ id: 'a' }, { id: 'b', hinge }])
  })

  it('does not count the doorway\'s own wall, nor a furnished room\'s furniture', () => {
    const room = makeRoom({ doors: [doorNear('top', 3)], furniture: [{ id: 'f', x: 3, y: 0.2, width: 1, depth: 1, rotation: 0 }] })
    expect(doorHinges([room])).toEqual({})
  })
})

describe('doors you open yourself', () => {
  const withDoor = (extra = {}) => makeRoom({ doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }], ...extra })
  const shutLeaf = (rooms) => buildWalkSegments(rooms, null, { openDoors: new Set() }).find((seg) => seg.r === 0.02)
  const doorway = () => ({ x: 10, z: 4 }) // the middle of the right wall's doorway in a 10 x 8 room
  const from = (x, z) => ({ x, z })

  it('lists every doorway with where it is, how wide it is and which floor it is on', () => {
    const [spot] = doorSpots([withDoor()])
    expect(spot).toMatchObject({ id: 'd', level: 0, y: 0 })
    expect(spot.width).toBeCloseTo(0.9, 9)
    expect(spot.x).toBeCloseTo(doorway().x, 6)
    expect(spot.z).toBeCloseTo(doorway().z, 6)
  })

  it('does not list an open doorway, which has no door to open', () => {
    const open = { id: 'o', wall: 'right', offset: 0.5, width: 1.2, preset: 'open' }
    expect(doorSpots([makeRoom({ doors: [open] })])).toEqual([])
    expect(doorSpots([withDoor({ doors: [open, { id: 'd', wall: 'left', offset: 0.5, width: 0.9 }] })]).map((s) => s.id)).toEqual(['d'])
  })

  it('lists a doorway two rooms share once, and one in an interior wall too', () => {
    const a = makeRoom({ id: 1, x: 0, doors: [{ id: 'shared', wall: 'right', offset: 0.5, width: 0.9 }] })
    const b = makeRoom({ id: 2, x: a.width, doors: [{ id: 'shared', wall: 'left', offset: 0.5, width: 0.9 }], interiorWalls: [{ id: 'w', x1: 2, y1: 4, x2: 8, y2: 4, thickness: 0.115, doors: [{ id: 'inner', offset: 0.5, width: 0.8 }] }] })
    expect(doorSpots([a, b]).map((s) => s.id).sort()).toEqual(['inner', 'shared'])
    expect(doorSpots([a, b]).find((s) => s.id === 'inner').z).toBeCloseTo(4, 6)
  })

  it('gives a doorway on an upper floor the height of that floor', () => {
    const upstairs = makeRoom({ id: 2, level: 1, doors: [{ id: 'up', wall: 'right', offset: 0.5, width: 0.9 }] })
    expect(doorSpots([makeRoom(), upstairs]).find((s) => s.id === 'up')).toMatchObject({ level: 1 })
    expect(doorSpots([makeRoom(), upstairs]).find((s) => s.id === 'up').y).toBeGreaterThan(2)
  })

  it('blocks a doorway with the shut door, stretching from one side of the opening to the other', () => {
    const leaf = shutLeaf([withDoor()])
    expect(Math.hypot(leaf.bx - leaf.ax, leaf.bz - leaf.az)).toBeCloseTo(0.9, 6) // across the whole opening
    expect(leaf.ax).toBeCloseTo(10, 6) // along the right wall's middle line
    expect(leaf.bx).toBeCloseTo(10, 6)
  })

  it('stops someone walking through a shut door, and lets them through once it is open', () => {
    const rooms = [withDoor()]
    const shut = buildWalkSegments(rooms, null, { openDoors: new Set() })
    const open = buildWalkSegments(rooms, null, { openDoors: new Set(['d']) })
    const walkOut = (segments) => {
      let pos = from(8, 4)
      for (let i = 0; i < 80; i++) pos = resolveCollisions({ x: pos.x + 0.05, z: pos.z }, segments)
      return pos
    }
    expect(walkOut(shut).x).toBeLessThan(10) // stopped at the door
    expect(walkOut(open).x).toBeGreaterThan(11) // out through the doorway
  })

  it('treats every door as open when no set is given, as before', () => {
    const rooms = [withDoor()]
    expect(buildWalkSegments(rooms)).toEqual(buildWalkSegments(rooms, null, { openDoors: new Set(['d']) }))
  })

  it('blocks a door in an interior wall when it is shut, too', () => {
    const room = makeRoom({ interiorWalls: [{ id: 'w', x1: 2, y1: 4, x2: 8, y2: 4, thickness: 0.115, doors: [{ id: 'inner', offset: 0.5, width: 0.9 }] }] })
    const shut = buildWalkSegments([room], null, { openDoors: new Set() })
    let pos = from(5, 3)
    for (let i = 0; i < 40; i++) pos = resolveCollisions({ x: pos.x, z: pos.z + 0.05 }, shut)
    expect(pos.z).toBeLessThan(4)
    const open = buildWalkSegments([room], null, { openDoors: new Set(['inner']) })
    pos = from(5, 3)
    for (let i = 0; i < 40; i++) pos = resolveCollisions({ x: pos.x - 0.0, z: pos.z + 0.05 }, open)
    expect(pos.z).toBeGreaterThan(4.5) // (through the doorway; the open leaf stands off to one side)
  })

  it('passes the open doors on to the floor\'s segments', () => {
    const rooms = [withDoor()]
    const shutSegments = buildLevelSegments(rooms, 0, new Set())
    const openSegments = buildLevelSegments(rooms, 0, new Set(['d']))
    expect(shutSegments).toHaveLength(openSegments.length)
    expect(shutSegments).not.toEqual(openSegments)
  })
})
