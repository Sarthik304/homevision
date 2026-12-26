import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { LIGHT_SHARE, lightAndAir } from './daylight'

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
const win = (id, wall, offset, width = 1.2, height = 1.2) => ({ id, wall, offset, width, height })
const codes = (entry) => entry.hints.map((h) => h.code)
const entryFor = (result, name) => result.rooms.find((r) => r.room.name === name)

describe('lightAndAir for the sample home', () => {
  const none = lightAndAir(INITIAL_ROOMS, null)
  const north = lightAndAir(INITIAL_ROOMS, 0)

  it('speaks about the rooms people live in and the toilets, and leaves the rest out', () => {
    const names = none.rooms.map((r) => r.room.name)
    expect(names).toEqual(expect.arrayContaining(['Bedroom 1', 'Bedroom 2', 'Bedroom 3', 'Living Room', 'Kitchen Dining', 'Toilet 1', 'Toilet 2', 'Co. Toilet 3']))
    ;['Store', 'Wash', 'Passage', 'Duct', 'Deck'].forEach((name) => expect(names).not.toContain(name))
    expect(none.notSure).toEqual([])
  })

  it('leaves out an open area with no walls, even a dining area inside the house', () => {
    expect(none.rooms.map((r) => r.room.name)).not.toContain('Dining')
  })

  it('points out a room with no outside window', () => {
    expect(codes(entryFor(none, 'Co. Toilet 3'))).toEqual(['no-window'])
    expect(entryFor(none, 'Co. Toilet 3').hints[0].text).toMatch(/exhaust fan/)
    expect(codes(entryFor(none, 'Kitchen Dining'))).toEqual(['no-outside-wall'])
    expect(codes(entryFor(none, 'Toilet 2'))).toEqual(['no-window'])
  })

  it('says a living room with only doors to the outside has only a door to the outside', () => {
    const living = entryFor(none, 'Living Room')
    expect(codes(living)).toEqual(['no-window'])
    expect(living.hints[0].text).toMatch(/only a door/)
  })

  it('notes a room with windows on one side only', () => {
    expect(codes(entryFor(none, 'Bedroom 2'))).toContain('one-side')
    expect(codes(entryFor(none, 'Bedroom 3'))).toContain('one-side')
    expect(codes(entryFor(none, 'Bedroom 1'))).not.toContain('one-side') // top and left
    expect(entryFor(none, 'Bedroom 2').hints.find((h) => h.code === 'one-side').text).toMatch(/cross-ventilation is poor/)
  })

  it('has nothing to say about a bedroom with big windows on two sides', () => {
    expect(entryFor(none, 'Bedroom 1').hints).toEqual([])
  })

  it('never says which way a window faces, or gives sun hints, until north is set', () => {
    none.rooms.forEach((entry) => {
      expect(entry.faces).toEqual([])
      expect(codes(entry)).not.toContain('afternoon-sun')
      expect(codes(entry)).not.toContain('morning-sun')
    })
  })

  it('says which way the windows face once north is set, and warns about the afternoon sun', () => {
    expect(entryFor(north, 'Bedroom 2').faces).toEqual(['north'])
    expect(entryFor(north, 'Bedroom 3').faces).toEqual(['east'])
    expect(codes(entryFor(north, 'Bedroom 3'))).toContain('morning-sun')
    expect(entryFor(north, 'Bedroom 1').faces.sort()).toEqual(['north', 'west'])
    const afternoon = entryFor(north, 'Bedroom 1').hints.find((h) => h.code === 'afternoon-sun')
    expect(afternoon.text).toMatch(/face west/)
    expect(afternoon.text).toMatch(/afternoon sun/)
  })

  it('turns the directions with north', () => {
    const turned = lightAndAir(INITIAL_ROOMS, 90) // north to the right of the page
    expect(entryFor(turned, 'Bedroom 2').faces).toEqual(['west']) // its window is on the top wall
    expect(entryFor(turned, 'Bedroom 3').faces).toEqual(['north']) // right wall
    expect(entryFor(turned, 'Bedroom 1').faces.sort()).toEqual(['south', 'west'])
    const slanted = lightAndAir(INITIAL_ROOMS, 40)
    expect(entryFor(slanted, 'Bedroom 2').faces).toEqual(['north-west'])
  })

  it('does not change the plan', () => {
    const before = JSON.stringify(INITIAL_ROOMS)
    lightAndAir(INITIAL_ROOMS, 123)
    expect(JSON.stringify(INITIAL_ROOMS)).toBe(before)
  })
})

describe('lightAndAir rules of thumb', () => {
  it('notes windows that are small for the floor', () => {
    // a 5 x 4 m room (20 square metres): two windows of 1 x 0.8 m are 8% of the floor, two of 2 x 1.2 m are 24%
    const small = lightAndAir([box(1, 'Bedroom', 0, 0, 5, 4, { windows: [win('a', 'left', 0.5, 1, 0.8), win('b', 'top', 0.5, 1, 0.8)] })], null)
    expect(small.rooms[0].hints.map((h) => h.code)).toEqual(['small-windows'])
    expect(small.rooms[0].hints[0].text).toMatch(/about 8% of the floor area/)
    const enough = lightAndAir([box(1, 'Bedroom', 0, 0, 5, 4, { windows: [win('a', 'left', 0.5, 2, 1.2), win('b', 'top', 0.5, 2, 1.2)] })], null)
    expect(enough.rooms[0].hints).toEqual([])
    expect(enough.rooms[0].share).toBeGreaterThan(LIGHT_SHARE)
  })

  it('counts only windows on outside walls, and a window with no height as the usual height', () => {
    const rooms = [box(1, 'Bedroom', 0, 0, 3, 3, { windows: [{ id: 'a', wall: 'left', offset: 0.5, width: 1 }, win('b', 'right', 0.5, 3, 3)] }), box(2, 'Study', 3, 0, 3, 3)]
    const entry = lightAndAir(rooms, null).rooms[0]
    expect(entry.windowCount).toBe(1)
    expect(entry.share).toBeCloseTo(1.2 / 9, 6)
  })

  it('says one side is poor when there is a wall to put another window on, and otherwise that only one wall faces outside', () => {
    const alone = lightAndAir([box(1, 'Bedroom', 0, 0, 4, 4, { windows: [win('a', 'left', 0.5, 2, 1.5)] })], null).rooms[0]
    expect(alone.hints.find((h) => h.code === 'one-side').text).toMatch(/cross-ventilation is poor/)
    // a room in the corner of a block: only its left wall faces outside
    const corner = lightAndAir([box(1, 'Bedroom', 0, 0, 4, 4, { windows: [win('a', 'left', 0.5, 2, 1.5)] }), box(2, 'Study', 4, 0, 4, 4), box(3, 'Study 2', 0, -4, 4, 4), box(4, 'Study 3', 0, 4, 4, 4)], null)
    const enclosed = corner.rooms.find((r) => r.room.name === 'Bedroom')
    expect(enclosed.hints.find((h) => h.code === 'one-side').text).toMatch(/Only one wall faces outside/)
  })

  it('does not call two windows on the same wall two sides, but does two on opposite walls', () => {
    const same = lightAndAir([box(1, 'Bedroom', 0, 0, 4, 4, { windows: [win('a', 'left', 0.2, 1.5, 1.5), win('b', 'left', 0.8, 1.5, 1.5)] })], null).rooms[0]
    expect(codes(same)).toContain('one-side')
    const both = lightAndAir([box(1, 'Bedroom', 0, 0, 4, 4, { windows: [win('a', 'left', 0.5, 2, 1.5), win('b', 'right', 0.5, 2, 1.5)] })], null).rooms[0]
    expect(codes(both)).not.toContain('one-side')
  })

  it('wants an outside window in a kitchen and a toilet, and in a toilet does not mind a small one', () => {
    const rooms = [box(1, 'Kitchen', 0, 0, 3, 3), box(2, 'Toilet', 10, 0, 1.5, 2, { windows: [win('a', 'top', 0.5, 0.6, 0.6)] })]
    const result = lightAndAir(rooms, null)
    expect(result.rooms[0].hints[0].text).toMatch(/kitchen with no outside window/i)
    expect(result.rooms[1].hints).toEqual([])
  })

  it('does not warn about the sun for a toilet', () => {
    const toilet = lightAndAir([box(1, 'Toilet', 0, 0, 1.5, 2, { windows: [win('a', 'right', 0.5, 0.6, 0.6)] })], 0).rooms[0]
    expect(codes(toilet)).toEqual([])
    expect(toilet.faces).toEqual(['east'])
  })

  it('counts a side with no wall that faces the open as air coming in', () => {
    const open = lightAndAir([box(1, 'Living Room', 0, 0, 5, 4, { walls: { top: true, bottom: true, left: true, right: false } })], 0).rooms[0]
    expect(codes(open)).toEqual([]) // no window, but open on a side: nothing to point out
  })

  it('says a room with no wall facing outside can only borrow light and air', () => {
    const rooms = [
      box(1, 'Study', 4, 4, 4, 4),
      box(2, 'North', 4, 0, 4, 4),
      box(3, 'South', 4, 8, 4, 4),
      box(4, 'West', 0, 4, 4, 4),
      box(5, 'East', 8, 4, 4, 4),
    ]
    expect(lightAndAir(rooms, null).rooms.find((r) => r.room.name === 'Study').hints[0].text).toMatch(/borrow light and air/)
  })

  it('is no help to a window on a wall that is switched off, or in a wall two rooms share', () => {
    const rooms = [box(1, 'Bedroom', 0, 0, 4, 4, { windows: [win('a', 'right', 0.5)] }), box(2, 'Study', 4, 0, 4, 4)]
    expect(lightAndAir(rooms, null).rooms.find((r) => r.room.name === 'Bedroom').windowCount).toBe(0)
  })
})

describe('lightAndAir with names it does not know', () => {
  it('gives no hint to a room that is not recognised, and names it in notSure', () => {
    const result = lightAndAir([box(1, 'Zorg', 0, 0, 3, 3), box(2, 'Room 3', 3, 0, 3, 3), box(3, 'Bedroom', 6, 0, 3, 3)], null)
    expect(result.rooms.map((r) => r.room.name)).toEqual(['Bedroom'])
    expect(result.notSure).toEqual(['Zorg', 'Room 3'])
  })

  it('does not crash on a missing, empty or odd name', () => {
    const rooms = [box(1, undefined, 0, 0, 3, 3), box(2, '', 3, 0, 3, 3), box(3, null, 6, 0, 3, 3), box(4, 42, 9, 0, 3, 3), box(5, '   ', 12, 0, 3, 3), box(6, 'Bedroom', 15, 0, 3, 3)]
    const result = lightAndAir(rooms, 10)
    expect(result.rooms.map((r) => r.room.id)).toEqual([6])
    expect(result.notSure).toEqual(['   '.trim()].filter(Boolean))
  })

  it('handles an empty plan and a plan with only an open area', () => {
    expect(lightAndAir([], null)).toEqual({ rooms: [], notSure: [] })
    expect(lightAndAir([box(1, 'Living Room', 0, 0, 3, 3, { walls: { top: false, bottom: false, left: false, right: false } })], 0).rooms).toEqual([])
  })

  it('treats a bad north as not set', () => {
    const rooms = [box(1, 'Bedroom', 0, 0, 5, 4, { windows: [win('a', 'left', 0.5, 2, 1.5)] })]
    ;[undefined, NaN, 'north', Infinity].forEach((north) => expect(lightAndAir(rooms, north).rooms[0].faces).toEqual([]))
  })
})

describe('lightAndAir on every ready-made home', () => {
  TEMPLATES.forEach((template) => {
    it(`works for the ${template.title}, with and without north`, () => {
      const rooms = buildTemplate(template.key)
      ;[null, 0, 90, 213].forEach((north) => {
        const result = lightAndAir(rooms, north)
        expect(result.rooms.length).toBeGreaterThan(3)
        expect(result.notSure).toEqual([])
        result.rooms.forEach((entry) => entry.hints.forEach((h) => expect(h.text.length).toBeGreaterThan(10)))
      })
    })
  })

  it('the 1 BHK has its windows on outside walls, so its bedroom has nothing to point out about a missing window', () => {
    const result = lightAndAir(buildTemplate('1bhk'), 0)
    const bedroom = result.rooms.find((r) => r.room.name === 'Bedroom')
    expect(codes(bedroom)).not.toContain('no-window')
    expect(bedroom.windowCount).toBe(2)
  })
})
