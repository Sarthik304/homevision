import { describe, expect, it } from 'vitest'
import { WALL_HEIGHT } from '../constants/levels'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { cutPictures, cutTrim, cutWindows, wallTopFor } from './cutaway'
import { sanitizeRooms } from './sanitizeRooms'
import { buildSolidSegments } from './wallSolids'
import { MIN_WALL_HEIGHT, boundaryHeight, boundaryWallName, cleanWallHeight, cutOffText, fittingsAbove, heightPresets, interiorHeight, isLowered, limitFor, noteFor, sameHeight, wallPartners, withBoundaryHeight } from './wallHeight'
import { twoRoomState } from '../test/fixtureRooms'

const bare = (overrides = {}) => ({ id: 'r1', name: 'Room', x: 0, y: 0, width: 4, height: 3, ...overrides })

describe('how high a wall is', () => {
  it('is the full height unless the wall was set lower', () => {
    expect(boundaryHeight({}, 'top')).toBe(WALL_HEIGHT)
    expect(boundaryHeight({ wallHeights: { top: 1.2 } }, 'top')).toBe(1.2)
    expect(boundaryHeight({ wallHeights: { top: 1.2 } }, 'left')).toBe(WALL_HEIGHT)
    expect(interiorHeight({})).toBe(WALL_HEIGHT)
    expect(interiorHeight({ height: 0.9 })).toBe(0.9)
  })

  it('is never above the full wall, never below the lowest, and a bad value is the full height', () => {
    expect(cleanWallHeight(WALL_HEIGHT + 1)).toBeNull()
    expect(cleanWallHeight(WALL_HEIGHT)).toBeNull()
    expect(cleanWallHeight(0)).toBe(MIN_WALL_HEIGHT)
    expect(cleanWallHeight(1.2349)).toBe(1.23)
    ;[NaN, '1.2', null, undefined, {}, Infinity].forEach((v) => expect(cleanWallHeight(v)).toBeNull())
    expect(boundaryHeight({ wallHeights: { top: 'tall' } }, 'top')).toBe(WALL_HEIGHT)
    expect(interiorHeight({ height: 99 })).toBe(WALL_HEIGHT)
    expect(isLowered(1.2)).toBe(true)
    expect(isLowered(WALL_HEIGHT)).toBe(false)
  })

  it('offers the usual heights in the plan unit, whole numbers of it', () => {
    const [full, half, low] = heightPresets('m')
    expect([full.meters, half.meters, low.meters]).toEqual([WALL_HEIGHT, 1.2, 0.9])
    expect(half.label).toContain('1.2 m')
    const feet = heightPresets('ft')
    expect(feet[1].meters).toBeCloseTo(4 * 0.3048, 1)
    expect(feet[1].label).toContain('4 ft')
    expect(feet[2].label).toContain('3 ft')
    expect(sameHeight(feet[1].meters, 1.2192)).toBe(true) // (a plan built in feet reads back as the same button)
  })

  it('names the wall for a heading or a screen reader', () => {
    expect(boundaryWallName('top')).toBe('Top wall')
    expect(boundaryWallName('notchV')).toBe('Notch (side) wall')
  })
})

describe('setting one wall of a room', () => {
  it('changes only that wall of that room', () => {
    const { rooms } = twoRoomState()
    const { rooms: next } = withBoundaryHeight(rooms, 1, 'top', 1.2)
    expect(next[0].wallHeights).toEqual({ top: 1.2 })
    expect(next[1].wallHeights).toBeUndefined()
    expect(boundaryHeight(next[0], 'bottom')).toBe(WALL_HEIGHT)
    expect(rooms[0].wallHeights).toBeUndefined() // (the plan it was given is not touched)
  })

  it('puts a wall back to the full height by dropping it, and the whole list once none is lowered', () => {
    const { rooms } = twoRoomState()
    let next = withBoundaryHeight(rooms, 1, 'top', 1.2).rooms
    next = withBoundaryHeight(next, 1, 'left', 0.9).rooms
    expect(next[0].wallHeights).toEqual({ top: 1.2, left: 0.9 })
    next = withBoundaryHeight(next, 1, 'top', WALL_HEIGHT).rooms
    expect(next[0].wallHeights).toEqual({ left: 0.9 })
    next = withBoundaryHeight(next, 1, 'left', null).rooms
    expect('wallHeights' in next[0]).toBe(false)
  })

  it('sets a wall two rooms share in both of them, as it is one wall', () => {
    const { rooms } = twoRoomState() // Living Room's right wall is Bedroom's left wall, both 10 m long
    expect(wallPartners(rooms, rooms[0], 'right').map((p) => [p.room.id, p.wallKey])).toEqual([[2, 'left']])
    const { rooms: next, partners } = withBoundaryHeight(rooms, 1, 'right', 1.2)
    expect(next[0].wallHeights).toEqual({ right: 1.2 })
    expect(next[1].wallHeights).toEqual({ left: 1.2 })
    expect(partners.map((r) => r.id)).toEqual([2])
    // and back again from the other side
    const back = withBoundaryHeight(next, 2, 'left', null).rooms
    expect(back.some((r) => r.wallHeights)).toBe(false)
  })

  it('leaves a neighbour alone where its wall is only partly this one, or on another floor', () => {
    const { rooms } = twoRoomState()
    const half = rooms.map((r) => (r.id === 2 ? { ...r, height: 5 } : r)) // Bedroom's left wall is only half as long
    expect(wallPartners(half, half[0], 'right')).toEqual([])
    expect(withBoundaryHeight(half, 1, 'right', 1.2).rooms[1].wallHeights).toBeUndefined()
    const upstairs = rooms.map((r) => (r.id === 2 ? { ...r, level: 1 } : r))
    expect(wallPartners(upstairs, upstairs[0], 'right')).toEqual([])
  })

  it('does nothing for a room that is not there', () => {
    const { rooms } = twoRoomState()
    expect(withBoundaryHeight(rooms, 99, 'top', 1.2).rooms).toBe(rooms)
  })
})

describe('a lower wall and the 3D view', () => {
  it('is a wall cut down to its own height, and the cut lowers it further only where the cut is lower', () => {
    expect(limitFor(null, WALL_HEIGHT)).toBeNull() // (a full wall with no cut: nothing changes)
    expect(limitFor(1.8, WALL_HEIGHT)).toBe(1.8)
    expect(limitFor(null, 1.2)).toBe(1.2)
    expect(limitFor(2.2, 1.2)).toBe(1.2) // (the cut is above this wall: it stays as low as it is)
    expect(limitFor(0.6, 1.2)).toBe(0.6)
    expect(wallTopFor(limitFor(2.2, 1.2))).toBe(1.2)
    expect(wallTopFor(null, 1.2)).toBe(1.2)
    expect(wallTopFor(0.5, 1.2)).toBe(0.5)
    expect(wallTopFor(5)).toBe(WALL_HEIGHT)
  })

  it('stops the fittings at the top of a short wall', () => {
    const limit = limitFor(null, 1.2)
    expect(cutWindows([{ start: 0, end: 1, bottom: 0.9, top: 2.1 }], limit)).toEqual([{ start: 0, end: 1, bottom: 0.9, top: 1.2 }])
    expect(cutWindows([{ start: 0, end: 1, bottom: 1.3, top: 2.1 }], limit)).toEqual([]) // (a window wholly above the wall is gone)
    expect(cutTrim({ y: 0, h: 2.1 }, limit)).toEqual([{ y: 0, h: 1.2 }])
    expect(cutTrim({ y: 2.1, h: 0.05 }, limit)).toEqual([])
    expect(cutPictures([{ bottom: 0.5, height: 0.5 }, { bottom: 1.4, height: 0.4 }], limit)).toEqual([{ bottom: 0.5, height: 0.5 }])
  })

  it('builds a short wall with a doorway through it right up to the wall top, and no wall above it', () => {
    const top = wallTopFor(limitFor(null, 1.2))
    const door = { start: 1, end: 2, bottom: 0, top: 2.1 }
    const segments = buildSolidSegments(4, [door], top)
    expect(Math.max(...segments.map((s) => s.y + s.h))).toBeCloseTo(1.2)
    expect(segments.some((s) => s.x >= 1 && s.x < 2)).toBe(false) // (the doorway is open all the way)
    const window = { start: 1, end: 2, bottom: 0.9, top: 2.1 }
    const above = buildSolidSegments(4, [window], top).filter((s) => s.x >= 1 && s.x < 2)
    expect(above).toEqual([{ x: 1, w: 1, y: 0, h: 0.9 }]) // (the wall is only the part under the window)
  })
})

describe('what a lower wall cuts off', () => {
  const wall = { doors: [{ id: 'd' }], windows: [{ id: 'w', sill: 0.9, height: 1.2 }], pictures: [{ id: 'p', bottom: 1.4, height: 0.4 }] }

  it('counts the doors, windows and pictures that reach above the new top', () => {
    expect(fittingsAbove(wall, 1.2)).toEqual({ doors: 1, windows: 1, pictures: 1 })
    expect(fittingsAbove(wall, 2.5)).toEqual({ doors: 0, windows: 0, pictures: 0 })
    expect(fittingsAbove({}, 1.2)).toEqual({ doors: 0, windows: 0, pictures: 0 })
  })

  it('says so in plain words, and says nothing when nothing is cut off', () => {
    expect(cutOffText({ doors: 1, windows: 1, pictures: 0 })).toBe('2 doors and windows here reach above the top of the wall, so they stop there in the 3D view.')
    expect(cutOffText({ doors: 0, windows: 1, pictures: 0 })).toBe('A door or window here reaches above the top of the wall, so it stops there in the 3D view.')
    expect(cutOffText({ doors: 0, windows: 0, pictures: 2 })).toBe('2 pictures hang above the top of the wall, so they are left out of the 3D view until the wall is higher.')
    expect(cutOffText({ doors: 0, windows: 0, pictures: 0 })).toBe('')
    expect(noteFor({}, WALL_HEIGHT, [])).toBe('')
  })

  it('tells where a wall is shared, and names the rooms', () => {
    const { rooms } = twoRoomState()
    expect(noteFor({}, 1.2, [rooms[1]])).toBe('This wall is shared with Bedroom, so its height is set there too.')
  })
})

describe('loading a plan', () => {
  it('keeps a plan that has no heights exactly as it is: the sample home and every template', () => {
    expect(sanitizeRooms(INITIAL_ROOMS)).toEqual(INITIAL_ROOMS)
    TEMPLATES.forEach((template) => {
      const rooms = buildTemplate(template.key, 'm')
      expect(sanitizeRooms(rooms)).toEqual(rooms)
    })
    expect(INITIAL_ROOMS.some((room) => 'wallHeights' in room)).toBe(false)
    expect(INITIAL_ROOMS.every((room) => Object.keys(room.wallHeights ?? {}).length === 0)).toBe(true)
  })

  it('keeps the heights of lower walls, to the centimetre, for the walls the room has', () => {
    const [room] = sanitizeRooms([bare({ wallHeights: { top: 1.2, left: 0.9049, notchV: 1 } })])
    expect(room.wallHeights).toEqual({ top: 1.2, left: 0.9 }) // (an L-shaped room's notch walls are not a rectangle's)
    const [l] = sanitizeRooms([bare({ shape: 'L', notchWidth: 1, notchHeight: 1, wallHeights: { notchV: 1 } })])
    expect(l.wallHeights).toEqual({ notchV: 1 })
  })

  it('drops what is not a lower wall: full heights, junk, and a list that is not a list of heights', () => {
    const [room] = sanitizeRooms([bare({ wallHeights: { top: 3, bottom: 'tall', left: NaN, right: 9, floor: 1 } })])
    expect('wallHeights' in room).toBe(false)
    ;[null, 5, 'x', [1, 2]].forEach((wallHeights) => expect('wallHeights' in sanitizeRooms([bare({ wallHeights })])[0]).toBe(false))
    expect(sanitizeRooms([bare({ wallHeights: { top: 0.01 } })])[0].wallHeights).toEqual({ top: MIN_WALL_HEIGHT })
  })

  it('keeps the height of a wall inside a room, and drops a bad one', () => {
    const wall = (extra) => ({ id: 'w', x1: 0, y1: 1, x2: 3, y2: 1, ...extra })
    const [room] = sanitizeRooms([bare({ interiorWalls: [wall({ height: 1.1 }), wall({ id: 'x', height: 'high' }), wall({ id: 'y', height: 9 }), wall({ id: 'z' })] })])
    expect(room.interiorWalls[0].height).toBe(1.1)
    ;[1, 2, 3].forEach((i) => expect('height' in room.interiorWalls[i]).toBe(false))
  })
})
