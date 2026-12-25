import { describe, expect, it } from 'vitest'
import { areaText, floorAreas, houseAreas, roomArea } from './areas'
import { DEFAULT_L_WALLS } from '../constants/lshape'

const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', ...extra })
const T = 0.23 // the usual outside wall

describe('floorAreas for one room', () => {
  it('takes the walls out of the carpet and puts them back in the built-up area', () => {
    const a = floorAreas([room()])
    expect(a.roomsTotal).toBeCloseTo(20, 6)
    expect(a.carpet).toBeCloseTo((5 - T) * (4 - T), 4) // half a wall off each side
    expect(a.builtUp).toBeCloseTo((5 + T) * (4 + T), 4) // out to the outer face
  })

  it('counts an open area (no walls) in full everywhere', () => {
    const a = floorAreas([room({ walls: { top: false, bottom: false, left: false, right: false } })])
    expect(a.carpet).toBeCloseTo(20, 6)
    expect(a.builtUp).toBeCloseTo(20, 6)
  })

  it('has no wall along a side that is switched off', () => {
    const a = floorAreas([room({ walls: { top: false, bottom: true, left: true, right: true } })])
    expect(a.carpet).toBeGreaterThan((5 - T) * (4 - T))
    expect(a.carpet).toBeLessThan(20)
  })

  it('follows a thicker wall', () => {
    const thin = floorAreas([room()])
    const thick = floorAreas([room({ wallThickness: 0.4 })])
    expect(thick.carpet).toBeLessThan(thin.carpet)
    expect(thick.carpet).toBeCloseTo((5 - 0.4) * (4 - 0.4), 4)
  })

  it('takes a partition inside the room out of the carpet but not out of the built-up area', () => {
    const none = floorAreas([room()])
    const wall = { id: 'w', x1: 2.5, y1: 0, x2: 2.5, y2: 4, thickness: 0.115 }
    const split = floorAreas([room({ interiorWalls: [wall] })])
    expect(none.carpet - split.carpet).toBeCloseTo(4 * 0.115, 4)
    expect(split.builtUp).toBeCloseTo(none.builtUp, 4)
  })

  it('takes the notch out of an L, and its walls follow the L', () => {
    const l = floorAreas([room({ shape: 'L', width: 6, height: 5, notchWidth: 2, notchHeight: 2, walls: DEFAULT_L_WALLS })])
    expect(l.roomsTotal).toBeCloseTo(26, 6)
    expect(l.carpet).toBeLessThan(26)
    expect(l.builtUp).toBeGreaterThan(26)
    // six sides, 22 m round (the same as its box), five corners pointing out and one dipping in: half a wall in all round
    expect(l.carpet).toBeCloseTo(26 - 22 * (T / 2) + (T / 2) ** 2 * (5 - 1), 3)
  })
})

describe('floorAreas for several rooms', () => {
  const left = room({ id: 1, width: 4, height: 4 })
  const right = room({ id: 2, name: 'Den', x: 4, width: 4, height: 4 })

  it('builds the wall between two neighbours once', () => {
    const a = floorAreas([left, right])
    expect(a.roomsTotal).toBeCloseTo(32, 6)
    expect(a.carpet).toBeCloseTo(2 * (4 - T) * (4 - T), 3)
    expect(a.builtUp).toBeCloseTo((8 + T) * (4 + T), 3) // one box, round the outside
  })

  it('gives each room its own carpet, which add up to the floor\'s', () => {
    const a = floorAreas([left, right])
    expect(a.rooms.map((r) => r.name)).toEqual(['Hall', 'Den'])
    expect(a.rooms[0].carpet).toBeCloseTo((4 - T) * (4 - T), 3)
    expect(a.rooms.reduce((sum, r) => sum + r.carpet, 0)).toBeCloseTo(a.carpet, 6)
  })

  it('is nothing for no rooms', () => {
    expect(floorAreas([])).toMatchObject({ carpet: 0, builtUp: 0, roomsTotal: 0, rooms: [] })
  })
})

describe('floorAreas for a room that is turned or four-sided', () => {
  it('measures a turned room the way it would be unturned', () => {
    const straight = floorAreas([room()])
    const turned = floorAreas([room({ rotation: 45 })])
    expect(turned.roomsTotal).toBeCloseTo(straight.roomsTotal, 6)
    expect(turned.carpet).toBeCloseTo(straight.carpet, 3)
    expect(turned.builtUp).toBeCloseTo(straight.builtUp, 3)
  })

  it('measures a four-sided room between its own floor and its outer face', () => {
    const quad = room({ shape: 'quad', width: 4, height: 4, corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 2 }, bl: { x: 0, y: 4 } } })
    const a = floorAreas([quad])
    expect(a.roomsTotal).toBeCloseTo(12, 4)
    expect(a.carpet).toBeLessThan(12)
    expect(a.builtUp).toBeGreaterThan(12)
  })

  it('has no walls at all in a turned room with every wall off', () => {
    const a = floorAreas([room({ rotation: 30, walls: { top: false, bottom: false, left: false, right: false } })])
    expect(a.carpet).toBeCloseTo(20, 6)
    expect(a.builtUp).toBeCloseTo(20, 6)
  })
})

describe('houseAreas', () => {
  it('adds up every floor, and keeps each floor\'s own figures', () => {
    const ground = room({ id: 1 })
    const upstairs = room({ id: 2, name: 'Bedroom', level: 1, width: 3, height: 3 })
    const house = houseAreas([ground, upstairs])
    expect(house.floors.map((f) => f.level)).toEqual([0, 1])
    expect(house.floors[1].roomsTotal).toBeCloseTo(9, 6)
    expect(house.carpet).toBeCloseTo(house.floors[0].carpet + house.floors[1].carpet, 6)
    expect(house.builtUp).toBeCloseTo(house.floors[0].builtUp + house.floors[1].builtUp, 6)
    expect(house.roomsTotal).toBeCloseTo(29, 6)
  })

  it('does not let one floor\'s walls reach into another', () => {
    const together = houseAreas([room({ id: 1 }), room({ id: 2, level: 1 })])
    const alone = floorAreas([room({ id: 1 })])
    expect(together.floors[0].carpet).toBeCloseTo(alone.carpet, 6)
    expect(together.floors[1].carpet).toBeCloseTo(alone.carpet, 6)
  })

  it('is one empty floor for an empty house', () => {
    expect(houseAreas([])).toMatchObject({ carpet: 0, builtUp: 0, roomsTotal: 0, floors: [{ level: 0, carpet: 0 }] })
  })
})

describe('roomArea and areaText', () => {
  it('keeps the room area the print sheet already used', () => {
    expect(roomArea(room())).toBe(20)
  })

  it('writes square feet whole, and square metres to a tenth', () => {
    expect(areaText(100, 'ft')).toBe('1,076 sq ft')
    expect(areaText(81.93, 'm')).toBe('81.9 m²')
    expect(areaText(0, 'ft')).toBe('0 sq ft')
  })
})
