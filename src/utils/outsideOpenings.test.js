import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { getRoomWallLayout } from './wallGeometry'
import { roomPointToHouse, roomWallEdges } from './sharedWalls'
import { outsideOf } from './outsideOpenings'

// a plain room in metres, with the walls all on
const box = (id, name, x, y, width, height, extra = {}) => ({
  id,
  name,
  shape: 'rect',
  x,
  y,
  width,
  height,
  rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true },
  wallColors: {},
  doors: [],
  windows: [],
  pictures: [],
  interiorWalls: [],
  furniture: [],
  ...extra,
})
const win = (id, wall, offset, extra = {}) => ({ id, wall, offset, width: 1, height: 1.2, ...extra })

describe('outsideOf: which walls face outside', () => {
  const rooms = [box(1, 'Living Room', 0, 0, 12, 10), box(2, 'Bedroom', 12, 0, 10, 10)]
  const out = outsideOf(rooms)

  it('says which way each wall faces on the plan, away from the room', () => {
    const angle = (id, key) => out.get(id).walls.find((w) => w.key === key).angle
    expect(angle(1, 'top')).toBe(0)
    expect(angle(1, 'right')).toBe(90)
    expect(angle(1, 'bottom')).toBe(180)
    expect(angle(1, 'left')).toBe(270)
  })

  it('leaves out the stretch of a wall that another room stands against', () => {
    const length = (id, key) => out.get(id).walls.find((w) => w.key === key).outerLength
    expect(length(1, 'right')).toBeCloseTo(0, 6) // shared with the bedroom
    expect(length(2, 'left')).toBeCloseTo(0, 6)
    expect(length(1, 'left')).toBeCloseTo(10, 6)
    expect(length(1, 'top')).toBeCloseTo(12, 6)
  })

  it('only counts rooms on the same floor', () => {
    const upstairs = outsideOf([box(1, 'Living Room', 0, 0, 12, 10), box(2, 'Bedroom', 0, 0, 12, 10, { level: 1 })])
    expect(upstairs.get(1).walls.every((w) => w.outerLength > 9)).toBe(true)
    expect(upstairs.get(2).walls.every((w) => w.outerLength > 9)).toBe(true)
  })
})

describe('outsideOf: windows and doors', () => {
  it('keeps the windows on outside walls and drops the ones in a wall two rooms share', () => {
    const rooms = [
      box(1, 'Living Room', 0, 0, 12, 10, { windows: [win('a', 'left', 0.5), win('b', 'right', 0.5)], doors: [{ id: 'd', wall: 'top', offset: 0.5, width: 1 }] }),
      box(2, 'Bedroom', 12, 0, 10, 10, { windows: [win('b', 'left', 0.5)] }),
    ]
    const out = outsideOf(rooms)
    expect(out.get(1).windows.map((w) => w.item.id)).toEqual(['a'])
    expect(out.get(1).windows[0].angle).toBe(270)
    expect(out.get(2).windows).toEqual([])
    expect(out.get(1).doors.map((d) => d.item.id)).toEqual(['d'])
    expect(out.get(1).doors[0].beyond).toBe('ground')
  })

  // A's bottom and right walls run the way they are drawn (left to right, top to bottom): a neighbour covering the first half of a
  // wall must hide an opening in the first half of it and leave one in the second half outside, for all four walls
  it.each([
    ['top', { x: 0, y: -10, w: 5, h: 10 }, 'x'],
    ['bottom', { x: 0, y: 10, w: 5, h: 10 }, 'x'],
    ['left', { x: -10, y: 0, w: 10, h: 5 }, 'y'],
    ['right', { x: 10, y: 0, w: 10, h: 5 }, 'y'],
  ])('knows which end of the %s wall a neighbour covers', (key, n) => {
    const rooms = [
      box(1, 'A', 0, 0, 10, 10, { windows: [win('near-start', key, 0.1), win('near-end', key, 0.9)] }),
      box(2, 'B', n.x, n.y, n.w, n.h),
    ]
    expect(outsideOf(rooms).get(1).windows.map((w) => w.item.id)).toEqual(['near-end'])
    // and the other half, covered by the neighbour, flips it
    const flipped = [
      box(1, 'A', 0, 0, 10, 10, { windows: [win('near-start', key, 0.1), win('near-end', key, 0.9)] }),
      box(2, 'B', key === 'top' || key === 'bottom' ? 5 : n.x, key === 'left' || key === 'right' ? 5 : n.y, n.w, n.h),
    ]
    expect(outsideOf(flipped).get(1).windows.map((w) => w.item.id)).toEqual(['near-start'])
  })

  it('does not count a window on a wall that is switched off, or one the plan has no wall for', () => {
    const rooms = [box(1, 'A', 0, 0, 10, 10, { walls: { top: false, bottom: true, left: true, right: true }, windows: [win('off', 'top', 0.5), win('lost', 'nowhere', 0.5), win('interior', 'wall-3', 0.5), win('ok', 'left', 0.5)] })]
    expect(outsideOf(rooms).get(1).windows.map((w) => w.item.id)).toEqual(['ok'])
  })

  it('copes with openings that are missing their size or place', () => {
    const rooms = [box(1, 'A', 0, 0, 10, 10, { windows: [{ id: 'x', wall: 'left', offset: 0.5 }, { id: 'y', wall: 'left', width: 1 }, { id: 'z', wall: 'left', offset: 0.5, width: 0 }, { id: 'ok', wall: 'left', offset: 0.5, width: 1 }] })]
    expect(outsideOf(rooms).get(1).windows.map((w) => w.item.id)).toEqual(['ok'])
  })

  it('tells a door to a deck from a door to the open ground', () => {
    const rooms = [
      box(1, 'Living Room', 0, 0, 10, 10, { doors: [{ id: 'to-deck', wall: 'left', offset: 0.5, width: 1 }, { id: 'in', wall: 'bottom', offset: 0.5, width: 1 }] }),
      box(2, 'Deck', -3, 0, 3, 10, { walls: { top: false, bottom: false, left: false, right: false } }),
    ]
    const doors = outsideOf(rooms).get(1).doors
    expect(doors.find((d) => d.item.id === 'to-deck').beyond).toBe('room')
    expect(doors.find((d) => d.item.id === 'in').beyond).toBe('ground')
  })
})

describe('outsideOf: where openings are, against the walls the plan draws', () => {
  // the walls of a room as the plan and the 3D view build them (wallGeometry.js): the middle of an opening along its wall must be
  // where outsideOf puts it, for every kind of room and wall
  const rotated = box(20, 'Turned', 30, 30, 8, 5, { rotation: 30, windows: [win('r-bottom', 'bottom', 0.8), win('r-left', 'left', 0.2), win('r-top', 'top', 0.3), win('r-right', 'right', 0.7)] })
  const bent = box(21, 'Bent', 50, 0, 8, 6, {
    shape: 'L',
    notchWidth: 3,
    notchHeight: 2,
    walls: { top: true, bottom: true, left: true, right: true, notchV: true, notchH: true },
    windows: [win('l-bottom', 'bottom', 0.7), win('l-left', 'left', 0.2), win('l-top', 'top', 0.4), win('l-right', 'right', 0.5), win('l-notch', 'notchH', 0.5)],
  })
  const quad = box(22, 'Four-sided', 70, 0, 6, 6, {
    shape: 'quad',
    corners: { tl: { x: 0, y: 0 }, tr: { x: 6, y: 1 }, br: { x: 5, y: 6 }, bl: { x: 1, y: 5 } },
    windows: [win('q-bottom', 'bottom', 0.7), win('q-left', 'left', 0.2), win('q-top', 'top', 0.4), win('q-right', 'right', 0.5)],
  })
  const plans = {
    'the sample home': INITIAL_ROOMS,
    'a turned, an L-shaped and a four-sided room': [rotated, bent, quad],
    ...Object.fromEntries(TEMPLATES.map((t) => [`the ${t.title} template`, buildTemplate(t.key)])),
  }

  Object.entries(plans).forEach(([name, rooms]) => {
    it(`matches the drawn walls in ${name}`, () => {
      const out = outsideOf(rooms)
      let checked = 0
      rooms.forEach((room) => {
        const { defs } = getRoomWallLayout(room, rooms)
        const edges = roomWallEdges(room)
        ;[...out.get(room.id).windows, ...out.get(room.id).doors].forEach((found) => {
          const def = defs.find((d) => d.key === found.wall)
          const edge = edges.find((e) => e.key === found.wall)
          const [, phi] = def.rotation
          const along = found.item.offset * def.length // (the opening's middle, unless it is pushed in from the end of the wall)
          const clamped = Math.min(def.length - found.width / 2, Math.max(found.width / 2, along))
          // that point on the wall's centre line, in the room's own frame and then on the plan
          const local = { x: room.width / 2 + def.position[0] + (clamped - def.length / 2) * Math.cos(phi), y: room.height / 2 + def.position[2] - (clamped - def.length / 2) * Math.sin(phi) }
          const drawn = roomPointToHouse(room, local.x, local.y)
          // (the drawn wall is set a little in from the outline, so compare only how far along the wall it is)
          const length = Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y)
          const u = { x: (edge.b.x - edge.a.x) / length, y: (edge.b.y - edge.a.y) / length }
          const gap = (drawn.x - found.at.x) * u.x + (drawn.y - found.at.y) * u.y
          expect(Math.abs(gap), `${room.name} ${found.wall}`).toBeLessThan(0.01)
          checked += 1
        })
      })
      expect(checked).toBeGreaterThan(0)
    })
  })
})

describe('outsideOf: the sample home', () => {
  const out = outsideOf(INITIAL_ROOMS)
  const named = (name) => out.get(INITIAL_ROOMS.find((r) => r.name === name).id)

  it('finds the windows on outside walls and the rooms with none', () => {
    expect(named('Bedroom 1').windows.map((w) => w.item.id).sort()).toEqual(['win-b1-left', 'win-b1-top'])
    expect(named('Bedroom 2').windows).toHaveLength(1)
    expect(named('Toilet 1').windows).toHaveLength(1)
    expect(named('Wash').windows).toHaveLength(0) // its window is in the wall it shares with the kitchen
    expect(named('Kitchen Dining').walls.every((w) => w.outerLength < 0.01)).toBe(true) // the rooms all round it
  })

  it('knows the entry door leads out to the open and the one to the deck leads to a room', () => {
    const doors = named('Living Room').doors
    expect(doors.find((d) => d.item.id === 'door-entry').beyond).toBe('ground')
    expect(doors.find((d) => d.item.id === 'door-living-deck').beyond).toBe('room')
  })

  it('has an entry for every room and never throws on the ready-made homes', () => {
    expect(out.size).toBe(INITIAL_ROOMS.length)
    TEMPLATES.forEach((t) => {
      const rooms = buildTemplate(t.key)
      expect(outsideOf(rooms).size).toBe(rooms.length)
    })
    expect(outsideOf([]).size).toBe(0)
  })
})
