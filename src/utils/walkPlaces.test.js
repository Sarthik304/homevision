import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildLevelSegments, buildWalkSegments, resolveCollisions } from './walkGeometry'
import { findEntrance, insideOutline, outlineOf, roomAt, roomSpot, roomTitle } from './walkPlaces'

function makeRoom(overrides = {}) {
  return {
    id: 1,
    name: 'Room',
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
const door = (overrides = {}) => ({ id: 'd', wall: 'bottom', offset: 0.5, width: 1, ...overrides })
const faces = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) }) // the way you look at this yaw

describe('roomAt', () => {
  const kitchen = makeRoom({ id: 1, name: 'Kitchen', width: 5 })
  const hall = makeRoom({ id: 2, name: 'Hall', x: 5, width: 4 })
  const upstairs = makeRoom({ id: 3, name: 'Study', level: 1, width: 5 })
  const rooms = [kitchen, hall, upstairs]

  it('names the room the spot is inside', () => {
    expect(roomAt(rooms, 0, 2, 3)).toBe(kitchen)
    expect(roomAt(rooms, 0, 7, 3)).toBe(hall)
  })

  it('only looks at the floor you are on', () => {
    expect(roomAt(rooms, 1, 2, 3)).toBe(upstairs)
    expect(roomAt(rooms, 1, 7, 3)).toBeNull()
  })

  it('still counts a spot a step outside the outline (in the doorway, or against the wall) as in the room', () => {
    expect(roomAt(rooms, 0, -0.3, 3)).toBe(kitchen)
    expect(roomAt(rooms, 0, 2, 8.3)).toBe(kitchen)
  })

  it('is null outside the house', () => {
    expect(roomAt(rooms, 0, -3, 3)).toBeNull()
    expect(roomAt(rooms, 0, 2, 20)).toBeNull()
  })

  it('knows the notch of an L-shaped room is not in it, and a turned room by where it really stands', () => {
    const l = makeRoom({ id: 4, name: 'L room', shape: 'L', width: 10, height: 8, notchWidth: 4, notchHeight: 3 })
    expect(roomAt([l], 0, 2, 2)).toBe(l)
    expect(roomAt([l], 0, 9, 1)).toBeNull() // (the notch is the top-right corner)
    expect(roomAt([l], 0, 9, 6)).toBe(l)
    // turned a quarter turn about its middle (5, 4): an 8-wide, 10-tall room standing on end
    const turned = makeRoom({ id: 5, name: 'Turned', rotation: 90 })
    expect(roomAt([turned], 0, 5, 0.5)).toBe(turned)
    expect(roomAt([turned], 0, 0.5, 4)).toBeNull()
  })
})

describe('roomTitle', () => {
  it('is the room\'s name, or "Room" for one that has none', () => {
    expect(roomTitle({ name: '  Kitchen ' })).toBe('Kitchen')
    expect(roomTitle({ name: '' })).toBe('Room')
    expect(roomTitle(undefined)).toBe('Room')
  })
})

describe('roomSpot', () => {
  it('is the middle of a plain room', () => {
    const spot = roomSpot(makeRoom())
    expect(spot.x).toBeCloseTo(5, 0)
    expect(spot.z).toBeCloseTo(4, 0)
  })

  it('stays inside an L-shaped room whose box middle falls in the notch', () => {
    const l = makeRoom({ shape: 'L', width: 10, height: 8, notchWidth: 8, notchHeight: 5 })
    const spot = roomSpot(l)
    expect(insideOutline(spot.x, spot.z, outlineOf(l))).toBe(true)
  })

  it('is moved clear of furniture standing in the middle', () => {
    const room = makeRoom({ furniture: [{ id: 'f', type: 'table', x: 4.5, y: 3.5, width: 1.5, depth: 1.5, rotation: 0 }] })
    const segments = buildWalkSegments([room])
    const spot = roomSpot(room, segments)
    expect(resolveCollisions(spot, segments)).toEqual(spot) // (nothing left to push it out of)
    expect(insideOutline(spot.x, spot.z, outlineOf(room))).toBe(true)
  })
})

describe('findEntrance', () => {
  it('has none when no door leads outside', () => {
    expect(findEntrance([makeRoom()], 0)).toBeNull() // (no doors at all)
    const two = [makeRoom({ id: 1, doors: [door({ wall: 'right', id: 'inner' })] }), makeRoom({ id: 2, x: 10, doors: [door({ wall: 'left', id: 'inner' })] })]
    expect(findEntrance(two, 0)).toBeNull() // (a doorway between two rooms)
    expect(findEntrance([], 0)).toBeNull()
  })

  it('starts just inside an outside door, facing in', () => {
    const bottom = findEntrance([makeRoom({ doors: [door({ wall: 'bottom' })] })], 0)
    expect(bottom.x).toBeCloseTo(5, 1)
    expect(bottom.z).toBeCloseTo(8 - 0.9, 1)
    expect(faces(bottom.yaw).z).toBeCloseTo(-1) // (facing up the plan, into the room)
    const left = findEntrance([makeRoom({ doors: [door({ wall: 'left' })] })], 0)
    expect(left.x).toBeCloseTo(0.9, 1)
    expect(faces(left.yaw).x).toBeCloseTo(1)
    const top = findEntrance([makeRoom({ doors: [door({ wall: 'top' })] })], 0)
    expect(faces(top.yaw).z).toBeCloseTo(1)
    const right = findEntrance([makeRoom({ doors: [door({ wall: 'right' })] })], 0)
    expect(faces(right.yaw).x).toBeCloseTo(-1)
  })

  it('faces in whichever way the room is turned', () => {
    const room = makeRoom({ rotation: 90, doors: [door({ wall: 'bottom' })] })
    const entrance = findEntrance([room], 0)
    expect(roomAt([room], 0, entrance.x, entrance.z)).toBe(room)
    const ahead = { x: entrance.x + faces(entrance.yaw).x * 2, z: entrance.z + faces(entrance.yaw).z * 2 }
    // two steps on it is still in the room: it faced the inside, not the outside
    expect(insideOutline(ahead.x, ahead.z, outlineOf(room))).toBe(true)
    const behind = { x: entrance.x - faces(entrance.yaw).x * 2, z: entrance.z - faces(entrance.yaw).z * 2 }
    expect(insideOutline(behind.x, behind.z, outlineOf(room))).toBe(false)
  })

  it('prefers the door called the Main door, then the outside door lowest on the plan', () => {
    const back = makeRoom({ id: 1, doors: [door({ id: 'back', wall: 'top' })] })
    const front = makeRoom({ id: 2, y: 8, doors: [door({ id: 'front', wall: 'bottom' })] })
    expect(findEntrance([back, front], 0).door).toBe('entrance')
    expect(findEntrance([back, front], 0).z).toBeGreaterThan(8) // (the one at the bottom of the plan)
    const main = makeRoom({ id: 1, doors: [door({ id: 'back', wall: 'top', preset: 'main' })] })
    const entrance = findEntrance([main, front], 0)
    expect(entrance.door).toBe('main door')
    expect(entrance.z).toBeLessThan(2) // (the Main door, though it is at the top)
  })

  it('does not count a door in a wall inside a room', () => {
    const room = makeRoom({ interiorWalls: [{ id: 'w', x1: 5, y1: 0, x2: 5, y2: 8, doors: [door({ id: 'inner', wall: undefined })] }] })
    expect(findEntrance([room], 0)).toBeNull()
  })

  it('only looks at the floor asked for', () => {
    const rooms = [makeRoom({ level: 1, doors: [door({ wall: 'bottom' })] }), makeRoom({ id: 2, x: 20 })]
    expect(findEntrance(rooms, 0)).toBeNull()
    expect(findEntrance(rooms, 1)).not.toBeNull()
  })

  it('is not put inside furniture standing at the door', () => {
    const room = makeRoom({ doors: [door({ wall: 'bottom' })], furniture: [{ id: 'f', type: 'table', x: 4.5, y: 6.2, width: 1, depth: 1, rotation: 0 }] })
    const segments = buildWalkSegments([room])
    const entrance = findEntrance([room], 0, segments)
    expect(entrance).not.toBeNull()
    expect(insideOutline(entrance.x, entrance.z, outlineOf(room))).toBe(true)
  })

  describe('in the sample home', () => {
    const segments = buildLevelSegments(INITIAL_ROOMS, 0, new Set())
    const entrance = findEntrance(INITIAL_ROOMS, 0, segments)

    it('starts in the Living Room at its entry door, facing in', () => {
      expect(roomAt(INITIAL_ROOMS, 0, entrance.x, entrance.z).name).toBe('Living Room')
      expect(faces(entrance.yaw).z).toBeCloseTo(-1)
      expect(entrance.door).toBe('entrance')
    })

    it('stands clear of every wall and piece of furniture', () => {
      const closest = Math.min(...segments.map((s) => {
        const dx = s.bx - s.ax
        const dz = s.bz - s.az
        const t = Math.max(0, Math.min(1, ((entrance.x - s.ax) * dx + (entrance.z - s.az) * dz) / (dx * dx + dz * dz || 1)))
        return Math.hypot(entrance.x - (s.ax + t * dx), entrance.z - (s.az + t * dz)) - s.r
      }))
      expect(closest).toBeGreaterThan(0.2)
    })

    it('has a spot to stand in every room that is in that room', () => {
      INITIAL_ROOMS.forEach((room) => {
        const spot = roomSpot(room, segments)
        expect(roomAt(INITIAL_ROOMS, 0, spot.x, spot.z).id).toBe(room.id)
      })
    })
  })
})
