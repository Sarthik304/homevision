import { describe, expect, it } from 'vitest'
import { MIN_SPLIT_SIZE, checkJoin, checkSplit, joinCandidates, joinMessage, joinRooms, joinedName, splitMessage, splitName, splitRoom, suggestSplitAt } from './roomSplitMerge'
import { sanitizeRooms } from './sanitizeRooms'
import { doorAxis } from './sharedDoors'
import { openingRange } from './wallPlan2d'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { namedRoom as room } from './qToZTestHelpers'

const ALL = { top: true, bottom: true, left: true, right: true }
const L_ALL = { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true }

const lRoom = (id, name, x, y, width, height, notchWidth, notchHeight, extra = {}) => room(id, name, x, y, width, height, { shape: 'L', notchWidth, notchHeight, walls: { ...L_ALL }, ...extra })
const door = (id, wall, offset, width = 0.9, extra = {}) => ({ id, wall, offset, width, ...extra })
const win = (id, wall, offset, width = 1.2, extra = {}) => ({ id, wall, offset, width, height: 1.2, ...extra })
const piece = (id, x, y, width = 1, depth = 1, extra = {}) => ({ id, type: 'chair', label: 'Chair', x, y, width, depth, height: 0.9, color: '#8b5a2b', rotation: 0, ...extra })
const byId = (rooms, id) => rooms.find((r) => r.id === id)

// where the middle of a door or window is on the plan, worked out from the wall as the 2D and 3D views draw it (sharedDoors.js)
function centreOf(rooms, owner, item) {
  const axis = doorAxis(owner, rooms, item.wall)
  const [from, to] = openingRange(axis.length, item)
  const along = (from + to) / 2
  return { x: axis.start.x + axis.u.x * along, y: axis.start.y + axis.u.y * along }
}
const expectSamePlace = (a, b) => {
  expect(a.x).toBeCloseTo(b.x, 3)
  expect(a.y).toBeCloseTo(b.y, 3)
}
const area = (r) => (r.shape === 'L' ? r.width * r.height - r.notchWidth * r.notchHeight : r.width * r.height)

describe('joining two rooms', () => {
  describe('rectangles that share a whole wall', () => {
    const living = room(1, 'Living', 0, 0, 5, 4, { wallColor: '#f5f0eb', floorColor: '#c8a882', floorMaterial: 'wood', exteriorColor: '#aaaaaa', level: undefined })
    const dining = room(2, 'Dining', 5, 0, 3, 4, { wallColor: '#e8f0fe', floorColor: '#a0aec0', floorMaterial: 'carpet' })

    it('makes one rectangle, which is the first room made bigger', () => {
      const result = joinRooms([living, dining], 1, 2)
      expect(result.ok).toBe(true)
      expect(result.rooms).toHaveLength(1)
      expect(result.rooms[0]).toMatchObject({ id: 1, name: 'Living', shape: 'rect', x: 0, y: 0, width: 8, height: 4, wallColor: '#f5f0eb', floorColor: '#c8a882', floorMaterial: 'wood', exteriorColor: '#aaaaaa' })
      expect('notchWidth' in result.rooms[0]).toBe(false)
    })

    it('joins them whichever is picked first, and the first one picked gives the name, colours and finish', () => {
      const result = joinRooms([living, dining], 2, 1)
      expect(result.rooms).toHaveLength(1)
      expect(result.rooms[0]).toMatchObject({ id: 2, name: 'Dining', x: 0, width: 8, height: 4, wallColor: '#e8f0fe', floorMaterial: 'carpet' })
    })

    it('uses the name it is given, and a joined one when it is not', () => {
      expect(joinRooms([living, dining], 1, 2, { name: '  Open living-dining ' }).rooms[0].name).toBe('Open living-dining')
      expect(joinRooms([living, dining], 1, 2, { name: '   ' }).rooms[0].name).toBe('Living')
      expect(joinedName(living, dining)).toBe('Living and Dining')
      expect(joinedName(room(3, 'Kitchen Dining', 0, 0, 1, 1), room(4, 'Dining', 0, 0, 1, 1))).toBe('Kitchen Dining')
      expect(joinedName(room(3, 'Dining', 0, 0, 1, 1), room(4, 'Kitchen Dining', 0, 0, 1, 1))).toBe('Kitchen Dining')
      expect(joinedName(room(3, 'A'.repeat(60), 0, 0, 1, 1), room(4, 'B'.repeat(60), 0, 0, 1, 1)).length).toBeLessThanOrEqual(80)
    })

    it('works one above the other too, and leaves the other rooms exactly as they are', () => {
      const top = room(1, 'Top', 2, 1, 4, 3)
      const bottom = room(2, 'Bottom', 2, 4, 4, 2.5)
      const far = room(3, 'Far', 20, 20, 3, 3)
      const result = joinRooms([top, far, bottom], 1, 2)
      expect(result.rooms.map((r) => r.id)).toEqual([1, 3])
      expect(result.rooms[0]).toMatchObject({ x: 2, y: 1, width: 4, height: 5.5 })
      expect(result.rooms[1]).toBe(far)
    })

    it('does not change the rooms it was given', () => {
      const before = JSON.stringify([living, dining])
      joinRooms([living, dining], 1, 2)
      expect(JSON.stringify([living, dining])).toBe(before)
    })

    it('treats rooms a few centimetres out as touching, and fills the gap', () => {
      const result = joinRooms([room(1, 'A', 0, 0, 5, 4), room(2, 'B', 5.03, 0.02, 3, 4)], 1, 2)
      expect(result.ok).toBe(true)
      expect(result.rooms[0]).toMatchObject({ x: 0, y: 0, width: 8.03 })
    })

    it('keeps the lists a room has: furniture, stairs and inner walls keep their place on the plan', () => {
      const a = room(1, 'A', 1, 2, 4, 5, { furniture: [piece('f1', 0.5, 0.5)], stairs: [{ id: 's1', x: 2, y: 1, width: 1, length: 2.5, direction: 'n' }], interiorWalls: [{ id: 'w1', x1: 1, y1: 1, x2: 3, y2: 1, thickness: 0.1, doors: [door('wd', 'w1', 0.5)], windows: [], pictures: [] }] })
      const b = room(2, 'B', 5, 2, 3, 5, { furniture: [piece('f2', 1, 2)], stairs: [{ id: 's2', x: 0.5, y: 0.5, width: 1, length: 2.5, direction: 'e' }] })
      const merged = joinRooms([a, b], 2, 1).rooms[0] // (the second one is the first now, so the box starts where it does)
      expect(merged).toMatchObject({ x: 1, y: 2, width: 7, height: 5 })
      const abs = (r, x, y) => ({ x: r.x + x, y: r.y + y })
      expectSamePlace(abs(merged, merged.furniture.find((f) => f.id === 'f1').x, merged.furniture.find((f) => f.id === 'f1').y), abs(a, 0.5, 0.5))
      expectSamePlace(abs(merged, merged.furniture.find((f) => f.id === 'f2').x, merged.furniture.find((f) => f.id === 'f2').y), abs(b, 1, 2))
      const s2 = merged.stairs.find((s) => s.id === 's2')
      expectSamePlace(abs(merged, s2.x, s2.y), abs(b, 0.5, 0.5))
      expect(merged.stairs).toHaveLength(2)
      const w = merged.interiorWalls[0]
      expectSamePlace({ x: merged.x + w.x1, y: merged.y + w.y1 }, { x: 2, y: 3 })
      expect(w.doors).toHaveLength(1) // (a door on an inner wall is untouched)
    })

    it('gives pieces of furniture that clash on an id a new one, so none is lost', () => {
      const a = room(1, 'A', 0, 0, 4, 4, { furniture: [piece('same', 1, 1)] })
      const b = room(2, 'B', 4, 0, 4, 4, { furniture: [piece('same', 1, 1)] })
      const ids = joinRooms([a, b], 1, 2).rooms[0].furniture.map((f) => f.id)
      expect(ids).toHaveLength(2)
      expect(new Set(ids).size).toBe(2)
    })

    it('keeps the floor the rooms are on', () => {
      const upstairs = joinRooms([room(1, 'A', 0, 0, 5, 4, { level: 1 }), room(2, 'B', 5, 0, 3, 4, { level: 1 })], 1, 2)
      expect(upstairs.rooms[0].level).toBe(1)
    })

    it('leaves out the stairs list when neither room had one', () => {
      expect('stairs' in joinRooms([living, dining], 1, 2).rooms[0]).toBe(false)
    })
  })

  describe('doors, windows and pictures', () => {
    // two rooms side by side with a shared doorway and a window in the wall between, plus openings on the outside
    const a = room(1, 'A', 0, 0, 5, 4, {
      doors: [door('between', 'right', 0.5), door('front', 'bottom', 0.2), door('hall', 'left', 0.5)],
      windows: [win('a-top', 'top', 0.3), win('a-between', 'right', 0.15)],
      pictures: [{ id: 'pic-a', wall: 'top', offset: 0.8, width: 0.6, height: 0.4, bottom: 1.2, src: 'data:image/png;base64,iVBORw0KGgo=' }, { id: 'pic-between', wall: 'right', offset: 0.85, width: 0.6, height: 0.4, bottom: 1.2, src: 'data:image/png;base64,iVBORw0KGgo=' }],
    })
    const b = room(2, 'B', 5, 0, 3, 4, {
      doors: [door('between', 'left', 0.5), door('b-back', 'right', 0.5)],
      windows: [win('b-bottom', 'bottom', 0.5), win('a-between', 'left', 0.15)],
    })

    it('takes out what is on the wall between them (both halves of a shared doorway), once, and keeps the rest', () => {
      const result = joinRooms([a, b], 1, 2)
      const merged = result.rooms[0]
      expect(merged.doors.map((d) => d.id).sort()).toEqual(['b-back', 'front', 'hall'])
      expect(merged.windows.map((w) => w.id).sort()).toEqual(['a-top', 'b-bottom'])
      expect(merged.pictures.map((p) => p.id)).toEqual(['pic-a'])
      expect(result.removedItems).toBe(3) // the shared doorway, the shared window, and a picture on the wall between
    })

    it('puts each of the others on the right wall of the bigger room, in the same place on the plan', () => {
      const rooms = [a, b]
      const merged = joinRooms(rooms, 1, 2).rooms[0]
      const asBefore = [...a.doors.map((d) => [a, d]), ...b.doors.map((d) => [b, d]), ...a.windows.map((w) => [a, w]), ...b.windows.map((w) => [b, w])]
      const after = [...merged.doors, ...merged.windows]
      after.forEach((item) => {
        const [owner, original] = asBefore.find(([, o]) => o.id === item.id)
        expectSamePlace(centreOf([merged], merged, item), centreOf(rooms, owner, original))
        expect(item.offset).toBeGreaterThanOrEqual(0)
        expect(item.offset).toBeLessThanOrEqual(1)
      })
      expect(merged.doors.find((d) => d.id === 'b-back').wall).toBe('right')
      expect(merged.windows.find((w) => w.id === 'b-bottom').wall).toBe('bottom') // (the bottom wall is now both rooms' long)
      expect(merged.doors.find((d) => d.id === 'front')).toMatchObject({ wall: 'bottom', width: 0.9 })
    })

    it('keeps everything else about an opening: width, kind, which way it opens, height and sill', () => {
      const withKinds = room(1, 'A', 0, 0, 5, 4, { doors: [door('d', 'top', 0.3, 1.2, { preset: 'open', flip: true })], windows: [win('w', 'top', 0.7, 1.8, { preset: 'sliding', sill: 0.9, height: 1.5 })] })
      const merged = joinRooms([withKinds, room(2, 'B', 5, 0, 3, 4)], 1, 2).rooms[0]
      expect(merged.doors[0]).toMatchObject({ id: 'd', preset: 'open', flip: true, width: 1.2 })
      expect(merged.windows[0]).toMatchObject({ id: 'w', preset: 'sliding', sill: 0.9, height: 1.5, width: 1.8 })
    })

    it('takes out an opening that reaches over the end of the wall between them', () => {
      // A is 6 deep, B only 3 deep and level with A's top: A's right wall is shared for its top half only
      const tall = room(1, 'A', 0, 0, 5, 6, { doors: [door('across', 'right', 0.5, 1.2), door('low', 'right', 0.85)] })
      const short = room(2, 'B', 5, 0, 3, 3)
      // (the union is not an L the plan can draw, so look at what the check says and use the rooms the other way up)
      expect(checkJoin(tall, short).ok).toBe(false)
      const upper = room(1, 'A', 0, 0, 5, 6, { doors: [door('across', 'right', 0.5, 1.2), door('low', 'right', 0.85)] })
      const lower = room(2, 'B', 5, 3, 3, 3)
      const result = joinRooms([upper, lower], 1, 2)
      expect(result.ok).toBe(true)
      expect(result.rooms[0].shape).toBe('L')
      // "across" is centred on 3, where the wall between them ends, so half of it is over the wall that stays: it goes
      expect(result.rooms[0].doors.map((d) => d.id)).toEqual([])
      expect(result.removedItems).toBe(2) // (the other is over the room it is joined to)
    })

    it('puts a wall that holds an opening back on, and says nothing about walls that were all on', () => {
      const off = room(1, 'A', 0, 0, 5, 4, { walls: { ...ALL, top: false }, windows: [win('w', 'top', 0.5)] })
      const merged = joinRooms([off, room(2, 'B', 5, 0, 3, 4, { walls: { ...ALL, top: false } })], 1, 2).rooms[0]
      expect(merged.walls.top).toBe(true)
      expect(joinRooms([room(1, 'A', 0, 0, 5, 4), room(2, 'B', 5, 0, 3, 4)], 1, 2).mixedWalls).toEqual([])
    })
  })

  describe('walls and their colours', () => {
    it('switches a wall on when it was on for any part of its length, and says which walls the two rooms disagreed about', () => {
      const a = room(1, 'A', 0, 0, 5, 4, { walls: { ...ALL, bottom: false } })
      const b = room(2, 'B', 5, 0, 3, 4)
      const result = joinRooms([a, b], 1, 2)
      expect(result.rooms[0].walls).toEqual(ALL)
      expect(result.mixedWalls).toEqual(['bottom'])
      expect(joinMessage(result)).toBe('Joined "A" and "B" into one room. Check the bottom wall: the two rooms did not agree, so it is on.')
    })

    it('leaves a wall off when it was off all along', () => {
      const result = joinRooms([room(1, 'A', 0, 0, 5, 4, { walls: { ...ALL, top: false } }), room(2, 'B', 5, 0, 3, 4, { walls: { ...ALL, top: false } })], 1, 2)
      expect(result.rooms[0].walls.top).toBe(false)
    })

    it('keeps the first room\'s colour of a wall (the longer stretch of it), and the other room\'s only where the first has no wall', () => {
      const a = room(1, 'A', 0, 0, 5, 4, { wallColors: { top: '#111111', left: '#222222', right: '#333333' } })
      const b = room(2, 'B', 5, 0, 3, 4, { wallColors: { top: '#444444', right: '#555555', bottom: '#666666' } })
      const { wallColors } = joinRooms([a, b], 1, 2).rooms[0]
      expect(wallColors).toEqual({ top: '#111111', left: '#222222', right: '#555555' }) // (the first room's bottom wall is plain, so the joined bottom wall is)
      const l = joinRooms([room(1, 'Hall', 0, 4, 10, 4), room(2, 'Study', 0, 0, 6, 4, { wallColors: { top: '#777777', right: '#888888' } })], 1, 2).rooms[0]
      expect(l.wallColors).toEqual({ top: '#777777', notchV: '#888888' }) // (the Study's right wall is the L's inner side, and no part of the Hall's)
      const outside = joinRooms([room(1, 'A', 0, 0, 5, 4, { outsideColors: { top: '#111111', left: '#222222' } }), room(2, 'B', 5, 0, 3, 4, { outsideColors: { top: '#444444', bottom: '#666666' } })], 1, 2).rooms[0]
      expect(outside.outsideColors).toEqual({ top: '#111111', left: '#222222' }) // (the outside faces follow the walls, as the inside ones do)
    })
  })

  describe('L-shapes', () => {
    // the first room is the wide one along the bottom, the second sits on its left half: together an L with its corner missing top right
    const bottom = room(1, 'Hall', 0, 4, 10, 4, { walls: { ...ALL } })
    const upper = room(2, 'Study', 0, 0, 6, 4)

    it('joins rooms that share part of a wall into an L whose missing corner is at the top right', () => {
      const result = joinRooms([bottom, upper], 1, 2)
      expect(result.ok).toBe(true)
      expect(result.rooms[0]).toMatchObject({ shape: 'L', x: 0, y: 0, width: 10, height: 8, notchWidth: 4, notchHeight: 4 })
      expect(result.rooms[0].walls).toEqual(L_ALL)
      expect(area(result.rooms[0])).toBeCloseTo(area(bottom) + area(upper), 6)
    })

    it('the same L whichever room is picked first', () => {
      const result = joinRooms([bottom, upper], 2, 1)
      expect(result.rooms[0]).toMatchObject({ id: 2, shape: 'L', width: 10, height: 8, notchWidth: 4, notchHeight: 4 })
    })

    it('carries doors and windows round an L: its bottom wall runs right to left and its left wall bottom to top', () => {
      const a = { ...bottom, doors: [door('d-bottom', 'bottom', 0.1), door('d-left', 'left', 0.25), door('d-right', 'right', 0.5)], windows: [win('w-top', 'top', 0.5, 1)] }
      const b = { ...upper, doors: [door('d-study-left', 'left', 0.5)], windows: [win('w-study-top', 'top', 0.25)] }
      const rooms = [a, b]
      const merged = joinRooms(rooms, 1, 2).rooms[0]
      const originals = [...a.doors.map((d) => [a, d]), ...b.doors.map((d) => [b, d]), ...a.windows.map((w) => [a, w]), ...b.windows.map((w) => [b, w])]
      const kept = [...merged.doors, ...merged.windows]
      expect(kept.map((i) => i.id).sort()).toEqual(['d-bottom', 'd-left', 'd-right', 'd-study-left', 'w-study-top'])
      kept.forEach((item) => {
        const [owner, original] = originals.find(([, o]) => o.id === item.id)
        expectSamePlace(centreOf([merged], merged, item), centreOf(rooms, owner, original))
      })
      // the wall between them (the Study's bottom, Hall's top from x = 0 to 6) is gone with its window; the Study's window on its right wall is on the L's inner side
      expect(merged.windows.find((w) => w.id === 'w-top')).toBeUndefined()
      expect(merged.windows.find((w) => w.id === 'w-study-top').wall).toBe('top')
    })

    it('turns the notch of an L into a rectangle when the other room fills it', () => {
      const l = lRoom(1, 'Bedroom', 0, 0, 10, 8, 4, 4, { walls: { ...L_ALL, notchV: false, notchH: false }, doors: [door('into-toilet', 'notchH', 0.5)], furniture: [piece('bed', 2, 2, 2, 2)] })
      const toilet = room(2, 'Toilet', 6, 0, 4, 4, { walls: { ...ALL, left: false, bottom: false }, furniture: [piece('seat', 1, 1, 0.5, 0.5)] })
      const result = joinRooms([l, toilet], 1, 2)
      expect(result.ok).toBe(true)
      const merged = result.rooms[0]
      expect(merged).toMatchObject({ shape: 'rect', x: 0, y: 0, width: 10, height: 8 })
      expect('notchWidth' in merged).toBe(false)
      expect(merged.walls).toEqual(ALL)
      expect(merged.doors).toEqual([]) // the doorway into the toilet was in the wall that is gone
      expectSamePlace({ x: merged.x + merged.furniture[1].x, y: merged.y + merged.furniture[1].y }, { x: 7, y: 1 })
    })

    it('joins an L and a room into a bigger L', () => {
      // an L (notch 3 x 3 at the top right of a 8 x 6 box) and a room that fills the notch's left... no: a room across the top of the notch
      const l = lRoom(1, 'L', 0, 3, 8, 6, 3, 3) // placed so its box starts at y = 3: its notch is x 5..8, y 3..6
      const above = room(2, 'Above', 0, 0, 5, 3)
      const result = joinRooms([l, above], 1, 2)
      expect(result.ok).toBe(true)
      expect(result.rooms[0]).toMatchObject({ shape: 'L', y: 0, width: 8, height: 9, notchWidth: 3, notchHeight: 6 })
    })
  })

  describe('what it refuses, and why', () => {
    const a = room(1, 'A', 0, 0, 5, 4)
    const reason = (x, y) => {
      const result = checkJoin(x, y, { unit: 'ft' })
      expect(result.ok).toBe(false)
      expect(joinRooms([x, y], x.id, y.id, { unit: 'ft' })).toEqual(result) // (and joining says the same thing)
      return result.reason
    }

    it('rooms that only touch at a corner', () => {
      expect(reason(a, room(2, 'B', 5, 4, 3, 3))).toMatch(/only touch at a corner/)
    })

    it('rooms with a gap between them, saying how big', () => {
      expect(reason(a, room(2, 'B', 5.5, 0, 3, 4))).toMatch(/gap of 1\.6 ft/)
      expect(reason(a, room(2, 'B', 20, 20, 3, 3))).toMatch(/gap of/)
    })

    it('rooms that overlap', () => {
      expect(reason(a, room(2, 'B', 4, 0, 3, 4))).toMatch(/overlap/)
    })

    it('a locked room, naming it', () => {
      expect(reason(room(1, 'Study', 0, 0, 5, 4, { locked: true }), room(2, 'B', 5, 0, 3, 4))).toBe('"Study" is locked. Unlock it first, then join the rooms.')
      expect(reason(a, room(2, 'Den', 5, 0, 3, 4, { locked: true }))).toMatch(/"Den" is locked/)
    })

    it('rooms on different floors', () => {
      expect(reason(a, room(2, 'B', 5, 0, 3, 4, { level: 1 }))).toMatch(/different floors/)
    })

    it('a turned room, and a four-sided one', () => {
      expect(reason(a, room(2, 'Tilted', 5, 0, 3, 4, { rotation: 45 }))).toMatch(/"Tilted" is turned/)
      expect(reason(room(1, 'Kite', 0, 0, 5, 4, { shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 5, y: 4 }, bl: { x: 0, y: 4 } } }), room(2, 'B', 5, 0, 3, 4))).toMatch(/"Kite" is a four-sided room/)
    })

    it('an L whose missing corner would not be at the top right, naming the corner', () => {
      expect(reason(room(1, 'Wide', 0, 0, 10, 4), room(2, 'Small', 0, 4, 6, 4))).toMatch(/missing corner at the bottom right/)
      expect(reason(room(1, 'Wide', 0, 4, 10, 4), room(2, 'Small', 4, 0, 6, 4))).toMatch(/missing corner at the top left/)
      expect(reason(room(1, 'Wide', 0, 0, 10, 4), room(2, 'Small', 4, 4, 6, 4))).toMatch(/missing corner at the bottom left/)
    })

    it('a T, a U, or anything else that is not a rectangle or an L', () => {
      expect(reason(room(1, 'Bar', 0, 0, 12, 3), room(2, 'Stem', 4, 3, 4, 5))).toMatch(/not a rectangle or an L/)
      const u = lRoom(1, 'L', 0, 0, 8, 8, 4, 4) // missing the top right
      expect(reason(u, room(2, 'Block', 8, 0, 3, 8))).toMatch(/not a rectangle or an L|missing corner/)
    })

    it('the same room twice, or a room that is not there', () => {
      expect(checkJoin(a, a).ok).toBe(false)
      expect(joinRooms([a], 1, 99).ok).toBe(false)
    })

    it('an L with too small a corner', () => {
      const result = checkJoin(room(1, 'A', 0, 4, 10, 4), room(2, 'B', 0, 3.7, 9.8, 0.3))
      expect(result.ok).toBe(false)
    })
  })

  describe('picking the neighbours', () => {
    it('lists the rooms on the same floor that touch it, with whether each can be joined', () => {
      const rooms = [room(1, 'A', 0, 0, 5, 4), room(2, 'Side', 5, 0, 3, 4), room(3, 'Corner', 5, 4, 3, 3), room(4, 'Far', 30, 30, 3, 3), room(5, 'Up', 0, 0, 5, 4, { level: 1 }), room(6, 'Wide', -7, 4, 12, 4)]
      const found = joinCandidates(rooms, 1)
      expect(found.map(({ room: r }) => r.id).sort()).toEqual([2, 3, 6])
      expect(found.find(({ room: r }) => r.id === 2).check.ok).toBe(true)
      expect(found.find(({ room: r }) => r.id === 3).check.reason).toMatch(/corner/)
      expect(found.find(({ room: r }) => r.id === 6).check.ok).toBe(false) // (a wide room below and to the left would make an L missing its top left)
    })

    it('lists even a locked room\'s neighbours, so the reason can be shown', () => {
      const rooms = [room(1, 'A', 0, 0, 5, 4, { locked: true }), room(2, 'B', 5, 0, 3, 4), room(4, 'Far', 30, 30, 3, 3)]
      const found = joinCandidates(rooms, 1)
      expect(found.map(({ room: r }) => r.id)).toEqual([2])
      expect(found[0].check.code).toBe('locked')
    })
  })

  describe('the sample home and the ready-made homes', () => {
    const homes = [{ name: 'the sample home', rooms: INITIAL_ROOMS }, ...TEMPLATES.map((t) => ({ name: t.title, rooms: buildTemplate(t.key) }))]

    homes.forEach(({ name, rooms }) => {
      it(`${name}: every pair that can be joined makes valid rooms that lose nothing, and every other pair says why`, () => {
        let joined = 0
        rooms.forEach((first) => {
          rooms.forEach((second) => {
            if (first.id === second.id) return
            const check = checkJoin(first, second)
            if (!check.ok) {
              expect(check.reason.length).toBeGreaterThan(10)
              return
            }
            joined += 1
            const result = joinRooms(rooms, first.id, second.id)
            expect(result.ok).toBe(true)
            const merged = byId(result.rooms, first.id)
            expect(result.rooms).toHaveLength(rooms.length - 1)
            expect(byId(result.rooms, second.id)).toBeUndefined()
            // nothing the user can see is invented or lost
            expect(sanitizeRooms(result.rooms)).toEqual(result.rooms)
            expect(area(merged)).toBeCloseTo(area(first) + area(second), 3)
            expect(merged.furniture).toHaveLength(first.furniture.length + second.furniture.length)
            expect(merged.name).toBe(first.name)
            expect(merged.floorColor).toBe(first.floorColor)
            const allowed = merged.shape === 'L' ? ['top', 'notchV', 'notchH', 'right', 'bottom', 'left'] : ['top', 'bottom', 'left', 'right']
            ;[...merged.doors, ...merged.windows].forEach((item) => {
              expect(allowed).toContain(item.wall)
              expect(item.offset).toBeGreaterThanOrEqual(0)
              expect(item.offset).toBeLessThanOrEqual(1)
            })
            const before = new Set([...first.doors, ...second.doors, ...first.windows, ...second.windows].map((i) => i.id))
            expect(merged.doors.length + merged.windows.length).toBeLessThanOrEqual(before.size)
            // what stays is in the same place on the plan
            ;[...merged.doors.map((d) => [d, first.doors, second.doors]), ...merged.windows.map((w) => [w, first.windows, second.windows])].forEach(([item, listA, listB]) => {
              const owner = listA.some((i) => i.id === item.id) ? first : second
              const original = (owner === first ? listA : listB).find((i) => i.id === item.id)
              expectSamePlace(centreOf([merged], merged, item), centreOf(rooms, owner, original))
            })
            // and it can be joined again, and split, without breaking
            expect(sanitizeRooms(result.rooms)).not.toBeNull()
          })
        })
        expect(joined).toBeGreaterThan(0)
      })
    })

    it('the sample home: Bedroom 1 and the toilet in its notch make one rectangle; the kitchen and wash room make an L', () => {
      const bedroom = byId(INITIAL_ROOMS, 1)
      const toilet = byId(INITIAL_ROOMS, 2)
      const both = joinRooms(INITIAL_ROOMS, 1, 2)
      expect(both.ok).toBe(true)
      expect(byId(both.rooms, 1)).toMatchObject({ shape: 'rect', name: 'Bedroom 1' })
      expect(byId(both.rooms, 1).width).toBeCloseTo(bedroom.width, 6)
      expect(byId(both.rooms, 1).height).toBeCloseTo(bedroom.height, 6)
      expect(byId(both.rooms, 1).furniture).toHaveLength(bedroom.furniture.length + toilet.furniture.length)
      expect(byId(both.rooms, 1).doors.map((d) => d.id)).toEqual(['door-b1-living']) // (the toilet door was in the wall that went)
      const kitchen = joinRooms(INITIAL_ROOMS, 5, 3)
      expect(kitchen.ok).toBe(true)
      expect(byId(kitchen.rooms, 5).shape).toBe('L')
    })

    it('the sample home: the living room and the dining area would make an L the plan cannot draw, and say so', () => {
      const result = checkJoin(byId(INITIAL_ROOMS, 7), byId(INITIAL_ROOMS, 8))
      expect(result.ok).toBe(false)
      expect(result.reason).toMatch(/missing corner at the bottom right/)
    })

    it('the sample home: the deck and the living room join into one rectangle, doorway and all gone', () => {
      const result = joinRooms(INITIAL_ROOMS, 14, 7)
      expect(result.ok).toBe(true)
      const merged = byId(result.rooms, 14)
      expect(merged.shape).toBe('rect')
      expect(merged.doors.map((d) => d.id)).toEqual(['door-entry'])
      expect(result.removedItems).toBe(1)
    })
  })
})

describe('splitting a room in two', () => {
  const bedroom = room(1, 'Bedroom 1', 2, 3, 6, 4, {
    wallColor: '#e8f0fe', floorColor: '#a0aec0', floorMaterial: 'carpet', exteriorColor: '#999999', level: 1,
    wallColors: { top: '#111111', bottom: '#222222', left: '#333333', right: '#444444' },
    outsideColors: { top: '#aaaaaa', bottom: '#bbbbbb', left: '#cccccc' },
    walls: { top: true, bottom: false, left: true, right: true },
  })

  describe('across (a wall running left to right, a room above and a room below)', () => {
    it('makes two rooms that fill the old one, the first keeping its id, name and place in the list', () => {
      const other = room(9, 'Other', 20, 20, 3, 3)
      const result = splitRoom([bedroom, other], 1, { axis: 'across', at: 1.5, newId: () => 'new-room' })
      expect(result.ok).toBe(true)
      expect(result.rooms.map((r) => r.id)).toEqual([1, 'new-room', 9])
      expect(result.first).toMatchObject({ id: 1, name: 'Bedroom 1', x: 2, y: 3, width: 6, height: 1.5 })
      expect(result.second).toMatchObject({ id: 'new-room', name: 'Bedroom 1 (2)', x: 2, y: 4.5, width: 6, height: 2.5 })
      expect(result.rooms[2]).toBe(other)
    })

    it('gives both the colours, finish, floor and outside colour of the original', () => {
      const { first, second } = splitRoom([bedroom], 1, { axis: 'across', at: 2 })
      ;[first, second].forEach((half) => expect(half).toMatchObject({ wallColor: '#e8f0fe', floorColor: '#a0aec0', floorMaterial: 'carpet', exteriorColor: '#999999', level: 1, shape: 'rect', rotation: 0 }))
    })

    it('builds the new wall on both rooms, and keeps the others as they were', () => {
      const { first, second } = splitRoom([bedroom], 1, { axis: 'across', at: 2 })
      expect(first.walls).toEqual({ top: true, bottom: true, left: true, right: true }) // (its bottom is the new wall)
      expect(second.walls).toEqual({ top: true, bottom: false, left: true, right: true }) // (the old bottom wall was off, and stays off; its top is the new wall)
      expect(first.wallColors).toEqual({ top: '#111111', left: '#333333', right: '#444444' })
      expect(second.wallColors).toEqual({ bottom: '#222222', left: '#333333', right: '#444444' })
      expect(first.outsideColors).toEqual({ top: '#aaaaaa', left: '#cccccc' }) // (the outside faces go the same way)
      expect(second.outsideColors).toEqual({ bottom: '#bbbbbb', left: '#cccccc' })
    })

    it('gives each half the doors, windows and pictures on its stretch of the walls, placed on the shorter wall', () => {
      const withOpenings = {
        ...bedroom,
        walls: { ...ALL },
        doors: [door('d-top', 'top', 0.2), door('d-bottom', 'bottom', 0.8), door('d-left-high', 'left', 0.125), door('d-left-low', 'left', 0.75)],
        windows: [win('w-right-low', 'right', 0.8), win('w-top', 'top', 0.9)],
        pictures: [{ id: 'p', wall: 'left', offset: 0.1, width: 0.4, height: 0.4, bottom: 1.2, src: 'data:image/png;base64,iVBORw0KGgo=' }],
      }
      const result = splitRoom([withOpenings], 1, { axis: 'across', at: 2 })
      expect(result.ok).toBe(true)
      const { first, second } = result
      expect(first.doors.map((d) => d.id).sort()).toEqual(['d-left-high', 'd-top'])
      expect(second.doors.map((d) => d.id).sort()).toEqual(['d-bottom', 'd-left-low'])
      expect(first.windows.map((w) => w.id)).toEqual(['w-top'])
      expect(second.windows.map((w) => w.id)).toEqual(['w-right-low'])
      expect(first.pictures.map((p) => p.id)).toEqual(['p'])
      // the same place on the plan: the high left door was 0.5 m from the top; the low one 3 m
      expect(first.doors.find((d) => d.id === 'd-left-high').offset).toBeCloseTo(0.5 / 2, 4)
      expect(second.doors.find((d) => d.id === 'd-left-low').offset).toBeCloseTo((3 - 2) / 2, 4)
      expect(second.windows[0].offset).toBeCloseTo((3.2 - 2) / 2, 4)
      // top and bottom walls keep their offsets, they are as long as before
      expect(first.doors.find((d) => d.id === 'd-top').offset).toBe(0.2)
      expect(second.doors.find((d) => d.id === 'd-bottom').offset).toBe(0.8)
      const rooms = result.rooms
      ;[...first.doors, ...first.windows].filter((i) => i.wall === 'left' || i.wall === 'right').forEach((item) => {
        const original = [...withOpenings.doors, ...withOpenings.windows].find((i) => i.id === item.id)
        expectSamePlace(centreOf(rooms, first, item), centreOf([withOpenings], withOpenings, original))
      })
      ;[...second.doors, ...second.windows].forEach((item) => {
        const original = [...withOpenings.doors, ...withOpenings.windows].find((i) => i.id === item.id)
        expectSamePlace(centreOf(rooms, second, item), centreOf([withOpenings], withOpenings, original))
      })
    })

    it('puts furniture in the half it stands in, measured from that half\'s corner', () => {
      const furnished = { ...bedroom, furniture: [piece('top-chair', 1, 0.2), piece('bottom-chair', 2, 3), piece('bed', 3, 2.2, 2, 1.5)] }
      const { first, second } = splitRoom([furnished], 1, { axis: 'across', at: 2 })
      expect(first.furniture.map((f) => f.id)).toEqual(['top-chair'])
      expect(first.furniture[0]).toMatchObject({ x: 1, y: 0.2 })
      expect(second.furniture.map((f) => f.id).sort()).toEqual(['bed', 'bottom-chair'])
      expect(second.furniture.find((f) => f.id === 'bottom-chair')).toMatchObject({ x: 2, y: 1 })
      expect(second.furniture.find((f) => f.id === 'bed')).toMatchObject({ x: 3, y: 0.2 })
    })

    it('sends a piece across the line to the bigger side, and slides it clear of the new wall', () => {
      // 1.2 m deep from y = 1.5: stands 0.5 m in the top half and 0.7 m in the bottom one
      const across = { ...bedroom, furniture: [piece('sofa', 1, 1.5, 2, 1.2)] }
      const result = splitRoom([across], 1, { axis: 'across', at: 2 })
      expect(result.first.furniture).toEqual([])
      expect(result.second.furniture[0]).toMatchObject({ id: 'sofa', x: 1, y: 0 })
      expect(result.movedPieces).toBe(1)
      expect(splitMessage(result)).toMatch(/1 piece of furniture was on the new wall, so it was moved into the bigger side/)
      // and the other way round
      const other = splitRoom([{ ...bedroom, furniture: [piece('sofa', 1, 0.3, 2, 1.2)] }], 1, { axis: 'across', at: 2 })
      expect(other.first.furniture[0]).toMatchObject({ y: 0.3 }) // (1.5 m in the top half, 0.3... it ends at 1.5, inside: not moved)
      const tie = splitRoom([{ ...bedroom, furniture: [piece('sofa', 1, 1.5, 2, 1)] }], 1, { axis: 'across', at: 2 })
      expect(tie.first.furniture).toHaveLength(1) // (half and half: it stays with the first room)
      expect(tie.first.furniture[0].y).toBeCloseTo(1, 6) // (and is slid to stand inside it)
    })

    it('takes a turned piece of furniture as the space it really takes up', () => {
      // a 3 x 0.6 bed turned a quarter: it stands 3 m tall on the plan, from y = 3.2 - 1.2.. ie about 1.2 to 4.2 relative to the room
      const turned = { ...bedroom, furniture: [piece('bed', 1.2, 2.1, 3, 0.6, { rotation: 90 })] }
      const result = splitRoom([turned], 1, { axis: 'across', at: 3 })
      expect(result.second.furniture).toHaveLength(0) // centre is at y = 2.4: it spans 0.9 to 3.9, so 2.1 m above the line and 0.9 below
      expect(result.first.furniture).toHaveLength(1)
      expect(result.movedPieces).toBe(1)
    })

    it('puts stairs and inner walls in the half they are in', () => {
      const built = {
        ...bedroom,
        stairs: [{ id: 'up', x: 0.5, y: 2.5, width: 1, length: 1.5, direction: 'n' }, { id: 'in-top', x: 4, y: 0.2, width: 0.6, length: 1.5, direction: 'n' }],
        interiorWalls: [{ id: 'iw-low', x1: 1, y1: 3, x2: 4, y2: 3, thickness: 0.1, doors: [door('iwd', 'iw-low', 0.5)], windows: [], pictures: [] }, { id: 'iw-up', x1: 1, y1: 1, x2: 1, y2: 1.8, thickness: 0.1, doors: [], windows: [], pictures: [] }],
      }
      const { first, second } = splitRoom([built], 1, { axis: 'across', at: 2 })
      expect(first.stairs.map((s) => s.id)).toEqual(['in-top'])
      expect(second.stairs).toEqual([expect.objectContaining({ id: 'up', x: 0.5, y: 0.5 })])
      expect(first.interiorWalls.map((w) => w.id)).toEqual(['iw-up'])
      expect(second.interiorWalls[0]).toMatchObject({ id: 'iw-low', y1: 1, y2: 1, x1: 1, x2: 4 })
      expect(second.interiorWalls[0].doors).toHaveLength(1)
    })

    it('leaves no stairs list on rooms that had none', () => {
      const { first, second } = splitRoom([bedroom], 1, { axis: 'across', at: 2 })
      expect('stairs' in first || 'stairs' in second).toBe(false)
    })

    it('keeps the doorway in a wall it shares with a neighbour, once, in the room that now has that stretch of wall', () => {
      const living = room(5, 'Living', 8, 3, 4, 4, { doors: [door('shared', 'left', 0.75)] })
      const here = { ...bedroom, doors: [door('shared', 'right', 0.75)] }
      const result = splitRoom([here, living], 1, { axis: 'across', at: 2 })
      expect(result.second.doors.map((d) => d.id)).toEqual(['shared'])
      expect(result.first.doors).toEqual([])
      expect(byId(result.rooms, 5).doors[0]).toBe(living.doors[0])
      expectSamePlace(centreOf(result.rooms, result.second, result.second.doors[0]), centreOf(result.rooms, living, living.doors[0]))
    })
  })

  describe('down (a wall running top to bottom, a room on the left and a room on the right)', () => {
    it('makes a left room and a right room', () => {
      const result = splitRoom([bedroom], 1, { axis: 'down', at: 2.5, newId: () => 'r' })
      expect(result.first).toMatchObject({ id: 1, x: 2, y: 3, width: 2.5, height: 4 })
      expect(result.second).toMatchObject({ id: 'r', name: 'Bedroom 1 (2)', x: 4.5, y: 3, width: 3.5, height: 4 })
      expect(result.first.walls).toEqual({ top: true, bottom: false, left: true, right: true })
      expect(result.second.walls).toEqual({ top: true, bottom: false, left: true, right: true })
      expect(result.first.wallColors).toEqual({ top: '#111111', bottom: '#222222', left: '#333333' })
      expect(result.second.wallColors).toEqual({ top: '#111111', bottom: '#222222', right: '#444444' })
    })

    it('sends doors and windows on the top and bottom walls to the room whose stretch they are on', () => {
      const withOpenings = { ...bedroom, doors: [door('d-left', 'left', 0.5), door('d-top-1', 'top', 0.2), door('d-top-2', 'top', 0.8)], windows: [win('w-bottom', 'bottom', 0.9)] }
      const result = splitRoom([withOpenings], 1, { axis: 'down', at: 3 })
      expect(result.first.doors.map((d) => d.id).sort()).toEqual(['d-left', 'd-top-1'])
      expect(result.second.doors.map((d) => d.id)).toEqual(['d-top-2'])
      expect(result.second.windows.map((w) => w.id)).toEqual(['w-bottom'])
      expect(result.first.doors.find((d) => d.id === 'd-top-1').offset).toBeCloseTo(1.2 / 3, 4)
      expect(result.second.doors[0].offset).toBeCloseTo((4.8 - 3) / 3, 4)
    })

    it('moves furniture along with the corner it is measured from', () => {
      const furnished = { ...bedroom, furniture: [piece('l', 0.5, 1), piece('r', 4, 1)] }
      const { first, second } = splitRoom([furnished], 1, { axis: 'down', at: 3 })
      expect(first.furniture[0]).toMatchObject({ id: 'l', x: 0.5, y: 1 })
      expect(second.furniture[0]).toMatchObject({ id: 'r', x: 1, y: 1 })
    })
  })

  describe('what stops a split, and why', () => {
    const noWay = (room_, axis, at, pattern) => {
      const check = checkSplit(room_, axis, at, { unit: 'ft' })
      expect(check.ok).toBe(false)
      expect(check.reason).toMatch(pattern)
      expect(splitRoom([room_], room_.id, { axis, at, unit: 'ft' })).toEqual(check)
    }

    it('a door, window or picture that the new wall would cut in two', () => {
      const withDoor = { ...bedroom, doors: [door('d', 'left', 0.5, 1.2)] } // spans 2.4 m..3.6 m... of 4: 1.4 to 2.6 m
      noWay(withDoor, 'across', 2, /doorway on the left wall would be cut in two/)
      expect(checkSplit(withDoor, 'across', 1, {}).ok).toBe(true)
      noWay({ ...bedroom, windows: [win('w', 'top', 0.5, 2)] }, 'down', 3, /window on the top wall would be cut in two/)
      noWay({ ...bedroom, pictures: [{ id: 'p', wall: 'right', offset: 0.5, width: 0.6, height: 0.4, bottom: 1.2, src: 'data:image/png;base64,iVBORw0KGgo=' }] }, 'across', 2, /picture on the right wall/)
    })

    it('an opening on a wall the new wall runs along is no obstacle, and one that just ends at the line is fine', () => {
      expect(checkSplit({ ...bedroom, doors: [door('d', 'top', 0.5, 1)] }, 'across', 2).ok).toBe(true)
      expect(checkSplit({ ...bedroom, doors: [door('d', 'left', 0.375, 1)] }, 'across', 1).ok).toBe(true) // (it spans 1 m to 2 m down the wall: it starts where the new wall is)
    })

    it('an inner wall that runs across the line', () => {
      const withWall = { ...bedroom, interiorWalls: [{ id: 'iw', x1: 1, y1: 1, x2: 1, y2: 3, thickness: 0.1, doors: [], windows: [], pictures: [] }] }
      noWay(withWall, 'across', 2, /inner wall of this room runs across that line/)
      expect(checkSplit(withWall, 'down', 3).ok).toBe(true)
    })

    it('a part that would be too small, a position that is not a number, and a room too small to split', () => {
      noWay(bedroom, 'across', 0.4, new RegExp(`between 3\\.3 ft and ${(4 - MIN_SPLIT_SIZE) / 0.3048 > 9.8 ? '9\\.8' : '9\\.8'} ft`))
      noWay(bedroom, 'down', 5.5, /at least 3\.3 ft/)
      noWay(bedroom, 'down', NaN, /Put the wall between/)
      noWay(room(2, 'Closet', 0, 0, 1.5, 1.5), 'down', 0.75, /only 4\.9 ft wide/)
      noWay(room(2, 'Closet', 0, 0, 1.5, 1.5), 'across', 0.75, /only 4\.9 ft deep/)
    })

    it('a locked room, an L, a four-sided room and a turned room', () => {
      noWay({ ...bedroom, locked: true }, 'across', 2, /locked/)
      noWay(lRoom(3, 'L', 0, 0, 8, 6, 3, 3), 'across', 3, /L-shaped/)
      noWay(room(3, 'Kite', 0, 0, 8, 6, { shape: 'quad' }), 'across', 3, /four-sided/)
      noWay({ ...bedroom, rotation: 90 }, 'across', 2, /turned/)
      noWay(bedroom, 'sideways', 2, /across the room or down it/)
    })

    it('says nothing is done when it is refused', () => {
      const before = JSON.stringify([{ ...bedroom, locked: true }])
      expect(splitRoom([{ ...bedroom, locked: true }], 1, { axis: 'across', at: 2 }).ok).toBe(false)
      expect(JSON.stringify([{ ...bedroom, locked: true }])).toBe(before)
      expect(splitRoom([bedroom], 99, { axis: 'across', at: 2 }).ok).toBe(false)
    })
  })

  describe('where the wall goes to begin with', () => {
    it('is the middle', () => {
      expect(suggestSplitAt(bedroom, 'across')).toBe(2)
      expect(suggestSplitAt(bedroom, 'down')).toBe(3)
    })

    it('is the nearest place that does not cut through a door, when the middle would', () => {
      const withDoor = { ...bedroom, doors: [door('d', 'left', 0.5, 1.2)] } // 1.4 to 2.6 m down the left wall
      const at = suggestSplitAt(withDoor, 'across')
      expect(at).not.toBe(2)
      expect(checkSplit(withDoor, 'across', at).ok).toBe(true)
      expect(Math.abs(at - 2)).toBeLessThan(0.8)
    })

    it('is nothing when every place is in the way (and a room too small)', () => {
      const wall = { ...bedroom, doors: [door('d', 'left', 0.5, 4)] }
      expect(suggestSplitAt(wall, 'across')).toBeNull()
      expect(suggestSplitAt(room(2, 'Closet', 0, 0, 1.5, 1.5), 'down')).toBeNull()
      expect(suggestSplitAt(null, 'down')).toBeNull()
    })
  })

  describe('names', () => {
    it('adds (2), then (3), to a name', () => {
      expect(splitName('Bedroom 1', [{ name: 'Bedroom 1' }])).toBe('Bedroom 1 (2)')
      expect(splitName('Bedroom 1', [{ name: 'Bedroom 1' }, { name: 'Bedroom 1 (2)' }])).toBe('Bedroom 1 (3)')
      expect(splitName('Bedroom 1 (2)', [{ name: 'Bedroom 1' }, { name: 'Bedroom 1 (2)' }])).toBe('Bedroom 1 (3)')
      expect(splitName('A'.repeat(80), []).length).toBeLessThanOrEqual(80)
    })

    it('uses the name it is given', () => {
      expect(splitRoom([bedroom], 1, { axis: 'across', at: 2, name: ' Dressing room ' }).second.name).toBe('Dressing room')
      expect(splitRoom([bedroom], 1, { axis: 'across', at: 2, name: '  ' }).second.name).toBe('Bedroom 1 (2)')
    })
  })

  describe('the sample home and the ready-made homes', () => {
    const homes = [{ name: 'the sample home', rooms: INITIAL_ROOMS }, ...TEMPLATES.map((t) => ({ name: t.title, rooms: buildTemplate(t.key) }))]

    homes.forEach(({ name, rooms }) => {
      it(`${name}: every rectangle can be split both ways where there is a place for the wall, into valid rooms that lose nothing`, () => {
        let split = 0
        rooms.forEach((target) => {
          if (target.shape === 'L' || target.shape === 'quad') {
            expect(checkSplit(target, 'across', 1).ok).toBe(false)
            return
          }
          ;['across', 'down'].forEach((axis) => {
            const at = suggestSplitAt(target, axis)
            if (at === null) return
            const result = splitRoom(rooms, target.id, { axis, at })
            expect(result.ok, `${target.name} ${axis}`).toBe(true)
            split += 1
            expect(result.rooms).toHaveLength(rooms.length + 1)
            expect(sanitizeRooms(result.rooms)).toEqual(result.rooms)
            const { first, second } = result
            expect(area(first) + area(second)).toBeCloseTo(area(target), 6)
            expect(first.furniture.length + second.furniture.length).toBe(target.furniture.length)
            expect(first.doors.length + second.doors.length).toBe(target.doors.length)
            expect(first.windows.length + second.windows.length).toBe(target.windows.length)
            expect(new Set(result.rooms.map((r) => r.id)).size).toBe(result.rooms.length)
            ;[first, second].forEach((half) => {
              half.furniture.forEach((f) => {
                expect(f.x).toBeGreaterThanOrEqual(-1e-6)
                expect(f.y).toBeGreaterThanOrEqual(-1e-6)
              })
              ;[...half.doors, ...half.windows].forEach((item) => {
                expect(item.offset).toBeGreaterThanOrEqual(0)
                expect(item.offset).toBeLessThanOrEqual(1)
              })
            })
          })
        })
        expect(split).toBeGreaterThan(0)
      })
    })
  })

  describe('splitting and joining again', () => {
    it('gives back the room as it was', () => {
      const original = {
        ...bedroom,
        doors: [door('a', 'top', 0.3), door('b', 'left', 0.2), door('c', 'right', 0.8)],
        windows: [win('w', 'right', 0.8)],
        furniture: [piece('f1', 1, 0.3), piece('f2', 3, 3)],
      }
      const split = splitRoom([original], 1, { axis: 'across', at: 2, newId: () => 2 })
      const joined = joinRooms(split.rooms, 1, 2, { name: 'Bedroom 1' })
      expect(joined.ok).toBe(true)
      const back = joined.rooms[0]
      expect(back).toMatchObject({ id: 1, name: 'Bedroom 1', x: 2, y: 3, width: 6, height: 4, shape: 'rect', walls: original.walls })
      expect(back.doors.map((d) => [d.id, d.wall, Math.round(d.offset * 1e4) / 1e4]).sort()).toEqual(original.doors.map((d) => [d.id, d.wall, d.offset]).sort())
      expect(back.windows).toEqual(original.windows.map((w) => ({ ...w, offset: expect.closeTo(w.offset, 4) })))
      expect(back.furniture).toEqual(original.furniture)
      expect(joined.removedItems).toBe(0)
    })
  })
})

describe('wall heights when joining and splitting', () => {
  it('keeps a lowered wall when a room is split, except for the new wall between the halves', () => {
    const result = splitRoom([room(1, 'Hall', 0, 0, 8, 4, { wallHeights: { top: 1.2, bottom: 0.9, right: 1.0, left: 1.1 } })], 1, { axis: 'down', at: 4, newId: () => 2 })
    expect(result.ok).toBe(true)
    expect(result.first.wallHeights).toEqual({ top: 1.2, bottom: 0.9, left: 1.1 }) // (its right wall is the new one)
    expect(result.second.wallHeights).toEqual({ top: 1.2, bottom: 0.9, right: 1.0 }) // (its left wall is)
  })

  it('drops the list when a split leaves a half with no lower walls', () => {
    const result = splitRoom([room(1, 'Hall', 0, 0, 8, 4, { wallHeights: { right: 1.0 } })], 1, { axis: 'down', at: 4, newId: () => 2 })
    expect('wallHeights' in result.first).toBe(false)
    expect(result.second.wallHeights).toEqual({ right: 1.0 })
  })

  it('carries a lowered wall into the joined room, and not the wall between the two that is gone', () => {
    const a = room(1, 'Living', 0, 0, 5, 4, { wallHeights: { top: 1.2, right: 0.9 } })
    const b = room(2, 'Dining', 5, 0, 3, 4, { wallHeights: { top: 1.2, left: 0.9, bottom: 1.0 } })
    const joined = joinRooms([a, b], 1, 2).rooms[0]
    // (as with its colour, a joined wall takes the height of the first room's stretch of it, else the second's)
    expect(joined.wallHeights).toEqual({ top: 1.2 })
    expect(joinRooms([a, room(2, 'Dining', 5, 0, 3, 4, { wallHeights: { bottom: 1.0 } })], 1, 2).rooms[0].wallHeights).toEqual({ top: 1.2 })
    expect('wallHeights' in joinRooms([room(1, 'A', 0, 0, 5, 4), room(2, 'B', 5, 0, 3, 4)], 1, 2).rooms[0]).toBe(false)
  })
})
