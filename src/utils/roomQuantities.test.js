import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { WALL_HEIGHT } from '../constants/levels'
import { DEFAULT_L_WALLS } from '../constants/lshape'
import { FLOOR_MATERIALS } from '../constants/floors'
import { houseAreas } from './areas'
import { planQuantities } from './quantities'
import { GROUPS, OTHER_FURNITURE, categoryOf, roomQuantities } from './roomQuantities'

const T = 0.23 // the usual outside wall
const H = WALL_HEIGHT
const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', walls: { ...WALLS }, wallColors: {}, wallColor: '#f5f0eb', floorColor: '#c8a882', doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const near = (value, expected, places = 6) => expect(value).toBeCloseTo(expected, places)
const rawOf = (counts, key) => counts.categories.find((c) => c.key === key)?.raw ?? 0
const roomLine = (counts, name, key) => counts.rooms.find((r) => r.name === name).lines.find((l) => l.key === key)?.raw ?? 0

// the room-by-room figures must add up to the whole home's: the shopping list's and the Area card's
function addsUp(rooms) {
  const counts = roomQuantities(rooms)
  const bill = planQuantities(rooms, 'm')
  const sum = (key) => counts.rooms.reduce((total, r) => total + (r.lines.find((l) => l.key === key)?.raw ?? 0), 0)
  near(counts.totals.floorArea, houseAreas(rooms).carpet)
  near(counts.totals.floorArea, bill.totals.floorArea)
  near(counts.totals.paintInside, bill.totals.paintInside)
  near(counts.totals.paintOutside, bill.totals.paintOutside)
  near(counts.totals.wallArea, bill.totals.wallArea)
  near(sum('paintIn'), bill.totals.paintInside)
  near(sum('paintOut'), bill.totals.paintOutside)
  near(sum('brick'), bill.totals.wallArea)
  expect(counts.totals.doors).toBe(bill.totals.doors)
  expect(counts.totals.windows).toBe(bill.totals.windows)
  expect(counts.totals.stairs).toBe(bill.totals.stairs)
  expect(counts.totals.furniture).toBe(bill.totals.furniture)
  return { counts, bill }
}

describe('one room', () => {
  it('counts its floor, its walls and its paint, and nothing it does not have', () => {
    const counts = roomQuantities([room()])
    const [hall] = counts.rooms
    near(roomLine(counts, 'Hall', 'floor:plain'), (5 - T) * (4 - T))
    near(roomLine(counts, 'Hall', 'brick'), 18 * H)
    near(roomLine(counts, 'Hall', 'paintIn'), (18 - 4 * T) * H)
    near(roomLine(counts, 'Hall', 'paintOut'), (18 + 4 * T) * H)
    expect(hall.lines.map((l) => l.group)).toEqual(['floors', 'walls', 'walls', 'walls'])
    expect(hall.floorName).toBe('') // (one floor: no floor to name)
  })

  it('counts doors and windows by their kind, and a size of its own as "other"', () => {
    const counts = roomQuantities([
      room({
        doors: [
          { id: 'a', wall: 'top', offset: 0.3, width: 1, preset: 'main' },
          { id: 'b', wall: 'bottom', offset: 0.3, width: 0.9, preset: 'bedroom' },
          { id: 'c', wall: 'bottom', offset: 0.7, width: 0.9, preset: 'bedroom' },
          { id: 'd', wall: 'left', offset: 0.5, width: 0.85 },
        ],
        windows: [{ id: 'w', wall: 'right', offset: 0.5, width: 1.2, height: 1.2, sill: 0.9, preset: 'sliding' }],
      }),
    ])
    expect(roomLine(counts, 'Hall', 'door:main')).toBe(1)
    expect(roomLine(counts, 'Hall', 'door:bedroom')).toBe(2)
    expect(roomLine(counts, 'Hall', 'door:other')).toBe(1)
    expect(roomLine(counts, 'Hall', 'window:sliding')).toBe(1)
    expect(categoryOf('door:other').label).toMatch(/Other door/)
  })

  it('counts furniture by kind, a kind the catalogue does not know as "other", and the stairs', () => {
    const piece = (id, type) => ({ id, type, label: type, x: 0, y: 0, width: 1, depth: 1, height: 1, rotation: 0 })
    const counts = roomQuantities([room({ furniture: [piece('a', 'bed'), piece('b', 'bed'), piece('c', 'sofa'), piece('d', 'something-new')], stairs: [{ id: 's', x: 1, y: 1, width: 1, length: 3, rotation: 0 }] })])
    expect(roomLine(counts, 'Hall', 'furn:bed')).toBe(2)
    expect(roomLine(counts, 'Hall', 'furn:sofa')).toBe(1)
    expect(roomLine(counts, 'Hall', OTHER_FURNITURE)).toBe(1)
    expect(roomLine(counts, 'Hall', 'stairs')).toBe(1)
  })

  it('counts the floor by the material it is made of', () => {
    const counts = roomQuantities([room({ floorMaterial: 'marble' })])
    expect(counts.rooms[0].lines[0].key).toBe('floor:marble')
    expect(counts.rooms[0].lines[0].label).toBe('Marble floor')
    expect(roomQuantities([room({ floorMaterial: 'unheard-of' })]).rooms[0].lines[0].key).toBe('floor:plain') // (a finish this version does not know is plain)
  })

  it('has a floor but no walls and no paint for an open area', () => {
    const counts = roomQuantities([room({ walls: { top: false, bottom: false, left: false, right: false } })])
    expect(counts.rooms[0].lines.map((l) => l.key)).toEqual(['floor:plain'])
  })

  it('gives each room a floor name only when there are several floors', () => {
    const counts = roomQuantities([room(), room({ id: 2, name: 'Upstairs', level: 1 })])
    expect(counts.rooms.map((r) => r.floorName)).toEqual(['Ground floor', 'Level 1'])
  })

  it('is empty for an empty plan', () => {
    expect(roomQuantities([])).toEqual({ empty: true, rooms: [], categories: [], totals: null })
  })
})

describe('a wall between two rooms', () => {
  it('is split half and half between them: a big room and a small one beside each other', () => {
    const big = room({ id: 1, name: 'Big', width: 5, height: 4 })
    const small = room({ id: 2, name: 'Small', x: 5, width: 3, height: 4 })
    const counts = roomQuantities([big, small])
    const bigWall = roomLine(counts, 'Big', 'brick')
    const smallWall = roomLine(counts, 'Small', 'brick')
    const between = 4 - T // (the wall between them runs from one outside wall to the other, along the middle)
    // all together: the two boxes' outside (24 m along the middle) and the wall between them, once
    near(bigWall + smallWall, (24 + between) * H)
    // each takes its own outside (14 m for the big room, 10 m for the small one) and half of the wall between them
    expect(Math.abs(bigWall - (14 + between / 2) * H)).toBeLessThan(1)
    expect(Math.abs(smallWall - (10 + between / 2) * H)).toBeLessThan(1)
    // (the rooms differ by 4 m of their own walls: if the shared wall were all one room's they would differ by 4 m, more or less, from that)
    expect(Math.abs(bigWall - smallWall - 4 * H)).toBeLessThan(1) // (a corner where the walls meet goes with the room that draws it, so not to the hair)
  })

  it('splits two rooms of one size evenly', () => {
    const counts = roomQuantities([room({ id: 1, name: 'A', width: 4 }), room({ id: 2, name: 'B', x: 4, width: 4 })])
    const a = roomLine(counts, 'A', 'brick')
    const b = roomLine(counts, 'B', 'brick')
    expect(Math.abs(a - b) / (a + b)).toBeLessThan(0.02)
    near(a + b, (24 + 4 - T) * H)
  })

  it('paints each room its own side: the inside faces are the room\'s, the outside ones are the builder\'s', () => {
    const counts = roomQuantities([room({ id: 1, name: 'A', width: 4 }), room({ id: 2, name: 'B', x: 4, width: 4 })])
    const bill = planQuantities([room({ id: 1, name: 'A', width: 4 }), room({ id: 2, name: 'B', x: 4, width: 4 })], 'm')
    near(roomLine(counts, 'A', 'paintIn') + roomLine(counts, 'B', 'paintIn'), bill.totals.paintInside)
    near(roomLine(counts, 'A', 'paintIn'), roomLine(counts, 'B', 'paintIn'))
    near(roomLine(counts, 'A', 'paintOut') + roomLine(counts, 'B', 'paintOut'), bill.totals.paintOutside)
  })

  it('gives a wall drawn inside a room to that room, with the paint on both its faces', () => {
    const wall = { id: 'p', x1: 2.5, y1: 0, x2: 2.5, y2: 4, thickness: 0.115, doors: [], windows: [] }
    const without = roomQuantities([room()])
    const split = roomQuantities([room({ interiorWalls: [wall] })])
    near(roomLine(split, 'Hall', 'brick') - roomLine(without, 'Hall', 'brick'), 4 * H) // (4 m of wall, one face)
    near(roomLine(split, 'Hall', 'paintIn') - roomLine(without, 'Hall', 'paintIn'), 2 * 4 * H)
  })

  it('counts a wall set lower at its own height', () => {
    const counts = roomQuantities([room({ wallHeights: { top: 1.2 } })])
    const full = roomQuantities([room()])
    const lowered = roomLine(full, 'Hall', 'brick') - roomLine(counts, 'Hall', 'brick')
    expect(lowered).toBeGreaterThan(4 * (H - 1.2)) // (about the 5 m of the top wall, 1.8 m lower)
    expect(lowered).toBeLessThan(5.5 * (H - 1.2))
    addsUp([room({ wallHeights: { top: 1.2 } })])
  })
})

describe('the sample home and the ready-made homes', () => {
  const homes = [['the sample home', () => INITIAL_ROOMS], ...TEMPLATES.map((t) => [`the ${t.title} home`, () => buildTemplate(t.key)])]

  it.each(homes)('%s: the rooms add up to the whole home', (name, make) => {
    const rooms = make()
    const { counts, bill } = addsUp(rooms)
    expect(counts.rooms).toHaveLength(rooms.length)
    // every line is a real, positive amount
    counts.rooms.forEach((r) => r.lines.forEach((l) => expect(Number.isFinite(l.raw) && l.raw > 0).toBe(true)))
    // the floors: each room's carpet area, added up by finish, is the shopping list's floor lines by finish
    FLOOR_MATERIALS.forEach((m) => {
      const listed = bill.sections.find((s) => s.key === 'floors').rows.filter((r) => r.item === `${m.label} floor`).reduce((sum, r) => sum + r.raw, 0)
      near(rawOf(counts, `floor:${m.key}`), listed)
    })
    // the doors and windows: each kind's count is the shopping list's
    ;['doors', 'windows'].forEach((section) => {
      const listed = new Map()
      bill.sections.find((s) => s.key === section).rows.forEach((r) => listed.set(r.item, (listed.get(r.item) ?? 0) + r.raw))
      counts.categories.filter((c) => c.group === section).forEach((c) => expect(c.raw).toBe(listed.get(c.label.startsWith('Other') ? section.slice(0, -1).replace(/^./, (s) => s.toUpperCase()) : c.label)))
    })
    // the rooms down the list are the plan's rooms, in order, with the groups in the order of the dialog
    expect(counts.rooms.map((r) => r.name)).toEqual(rooms.map((r) => r.name))
    counts.rooms.forEach((r) => {
      const order = r.lines.map((l) => GROUPS.findIndex((g) => g.key === l.group))
      expect(order).toEqual([...order].sort((a, b) => a - b))
    })
  })
})

describe('plans of every sort', () => {
  // a seeded random number, so a failure can be run again
  const random = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)

  it('adds up for rooms of every shape, turned, on several floors, with openings, partitions, stairs and furniture', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const next = random(seed)
      const rooms = Array.from({ length: 1 + Math.floor(next() * 7) }, (_, i) => {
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
          floorMaterial: FLOOR_MATERIALS[Math.floor(next() * FLOOR_MATERIALS.length)].key,
          ...(next() < 0.3 ? { rotation: Math.floor(next() * 360) } : {}),
          ...(shape === 'L' ? { notchWidth: width / 3, notchHeight: height / 3, walls: { ...DEFAULT_L_WALLS } } : {}),
          ...(shape === 'quad' ? { corners: { tl: { x: next(), y: 0 }, tr: { x: width, y: next() }, br: { x: width - next(), y: height }, bl: { x: 0, y: height - next() } } } : {}),
          ...(next() < 0.3 ? { walls: { top: next() < 0.5, bottom: true, left: next() < 0.5, right: true, ...(shape === 'L' ? { notchV: true, notchH: false } : {}) } } : {}),
          ...(next() < 0.3 ? { wallThickness: 0.1 + next() * 0.3 } : {}),
          ...(next() < 0.3 ? { wallHeights: { top: 1.2 } } : {}),
          doors: [{ id: `d${i}`, wall: 'top', offset: next(), width: 0.9, preset: next() < 0.5 ? 'bedroom' : undefined }],
          windows: [{ id: `w${i}`, wall: 'bottom', offset: next(), width: 1.2, height: 1.2, sill: 0.9 }],
          interiorWalls: next() < 0.4 ? [{ id: `p${i}`, x1: 1, y1: 0, x2: 1, y2: 2, thickness: 0.115, doors: [], windows: [] }] : [],
          stairs: next() < 0.3 ? [{ id: `s${i}`, x: 1, y: 1, width: 1, length: 3, rotation: 0 }] : [],
          furniture: [{ id: `f${i}`, type: 'bed', label: 'Bed', x: 0, y: 0, width: 1.6, depth: 2, height: 0.6, rotation: 0 }],
        })
      })
      const { counts } = addsUp(rooms)
      counts.rooms.forEach((r) => r.lines.forEach((l) => expect(Number.isFinite(l.raw) && l.raw >= 0, `seed ${seed}: ${r.name} ${l.key}`).toBe(true)))
    }
  })
})
