// Set-up the quantities tests share (not a test itself): a plain 5 x 4 m hall, and a seeded set of random rooms of every sort.
import { expect } from 'vitest'
import { FLOOR_MATERIALS } from '../constants/floors'
import { DEFAULT_L_WALLS } from '../constants/lshape'

export const room = (extra) => ({
  id: 1,
  name: 'Hall',
  x: 0,
  y: 0,
  width: 5,
  height: 4,
  shape: 'rect',
  walls: { top: true, bottom: true, left: true, right: true },
  wallColors: {},
  wallColor: '#f5f0eb',
  floorColor: '#c8a882',
  doors: [],
  windows: [],
  pictures: [],
  interiorWalls: [],
  furniture: [],
  ...extra,
})

// a rectangle of the given place and size with four walls and nothing in it, and (with an empty `extra`) a 10 x 8 m one at the origin: the sort of
// room the wall and walkthrough tests start from
export const rectRoom = (id, x, y, width, height, extra = {}) => ({
  id,
  name: `R${id}`,
  x,
  y,
  width,
  height,
  shape: 'rect',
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

// the same, named, with the wall and floor colours a new room starts with: what the join, split and vastu tests start from
export const namedRoom = (id, name, x, y, width, height, extra = {}) => rectRoom(id, x, y, width, height, { name, wallColor: '#ffffff', floorColor: '#d4c5a9', ...extra })

export const makeRoom = (overrides = {}) => rectRoom(1, 0, 0, 10, 8, { name: 'Room', ...overrides })

export const near = (value, expected, places = 6) => expect(value).toBeCloseTo(expected, places)

// 1 to 7 rooms of every shape, turned, on several floors, with openings, partitions and furniture, from a seed so that a failure can be run
// again. `rich` adds what the room-by-room count looks at too: floor materials, lowered walls, door presets and stairs.
export function randomRooms(seed, rich = false) {
  const next = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
  return Array.from({ length: 1 + Math.floor(next() * 7) }, (_, i) => {
    const shape = ['rect', 'rect', 'L', 'quad'][Math.floor(next() * 4)]
    const width = 2 + next() * 6
    const height = 2 + next() * 6
    return room({
      id: i + 1,
      name: `Room ${i + 1}`,
      x: Math.round(next() * 12),
      y: Math.round(next() * 12),
      width,
      height,
      shape,
      level: next() < 0.3 ? 1 : 0,
      ...(rich ? { floorMaterial: FLOOR_MATERIALS[Math.floor(next() * FLOOR_MATERIALS.length)].key } : {}),
      ...(next() < 0.3 ? { rotation: Math.floor(next() * 360) } : {}),
      ...(shape === 'L' ? { notchWidth: width / 3, notchHeight: height / 3, walls: { ...DEFAULT_L_WALLS } } : {}),
      ...(shape === 'quad' ? { corners: { tl: { x: next(), y: 0 }, tr: { x: width, y: next() }, br: { x: width - next(), y: height }, bl: { x: 0, y: height - next() } } } : {}),
      ...(next() < 0.3 ? { walls: { top: next() < 0.5, bottom: true, left: next() < 0.5, right: true, ...(shape === 'L' ? { notchV: true, notchH: false } : {}) } } : {}),
      ...(next() < 0.3 ? { wallThickness: 0.1 + next() * 0.3 } : {}),
      ...(rich && next() < 0.3 ? { wallHeights: { top: 1.2 } } : {}),
      doors: [{ id: `d${i}`, wall: 'top', offset: next(), width: 0.9, ...(rich ? { preset: next() < 0.5 ? 'bedroom' : undefined } : {}) }],
      windows: [{ id: `w${i}`, wall: 'bottom', offset: next(), width: 1.2, height: 1.2, sill: 0.9 }],
      interiorWalls: next() < 0.4 ? [{ id: `p${i}`, x1: 1, y1: 0, x2: 1, y2: 2, thickness: 0.115, doors: [], windows: [] }] : [],
      ...(rich ? { stairs: next() < 0.3 ? [{ id: `s${i}`, x: 1, y: 1, width: 1, length: 3, rotation: 0 }] : [] } : {}),
      furniture: [{ id: `f${i}`, type: 'bed', label: 'Bed', x: 0, y: 0, width: 1.6, depth: 2, height: 0.6, rotation: 0 }],
    })
  })
}
