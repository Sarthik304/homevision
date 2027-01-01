import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from './furniture'
import { CUSTOM_TYPE, FURNITURE_ROOMS, pickerRooms, roomForName, roomPieces } from './furnitureRooms'

const known = new Set(FURNITURE_PRESETS.map((p) => p.type))
const room = (key) => FURNITURE_ROOMS.find((r) => r.key === key)
const typesOf = (key) => room(key).types

describe('the rooms of the furniture picker', () => {
  it('has every piece of the catalogue in at least one room, except the custom item', () => {
    const listed = new Set(FURNITURE_ROOMS.flatMap((r) => r.types))
    const missing = FURNITURE_PRESETS.filter((p) => p.type !== CUSTOM_TYPE && !listed.has(p.type)).map((p) => p.type)
    expect(missing).toEqual([])
    expect(listed.has(CUSTOM_TYPE)).toBe(false)
  })

  it('lists no piece the catalogue does not have, and none twice in the same room', () => {
    FURNITURE_ROOMS.forEach((r) => {
      expect(r.types.filter((type) => !known.has(type)), r.name).toEqual([])
      expect(new Set(r.types).size, r.name).toBe(r.types.length)
    })
  })

  it('has unique keys and names, each with something in it', () => {
    expect(new Set(FURNITURE_ROOMS.map((r) => r.key)).size).toBe(FURNITURE_ROOMS.length)
    expect(new Set(FURNITURE_ROOMS.map((r) => r.name)).size).toBe(FURNITURE_ROOMS.length)
    FURNITURE_ROOMS.forEach((r) => expect(roomPieces(r, FURNITURE_PRESETS).length, r.name).toBe(r.types.length))
  })

  it('starts each room with what people look for first', () => {
    const first = Object.fromEntries(FURNITURE_ROOMS.map((r) => [r.key, r.types[0]]))
    expect(first).toEqual({
      living: 'sofa',
      bedroom: 'double-bed',
      kitchen: 'kitchen-counter',
      bathroom: 'toilet',
      dining: 'large-dining-table',
      study: 'desk',
      pooja: 'pooja-unit',
      outside: 'car',
      fittings: 'ceiling-fan',
      people: 'person-adult',
    })
    // the everyday pieces come before the unusual ones
    const before = (key, a, b) => expect(typesOf(key).indexOf(a), `${a} before ${b} in ${key}`).toBeLessThan(typesOf(key).indexOf(b))
    before('living', 'sofa', 'pouf')
    before('living', 'coffee-table', 'cube-shelf')
    before('living', 'tv-unit', 'lego-sofa')
    before('bedroom', 'wardrobe', 'toy-box')
    before('bedroom', 'bedside-table', 'clothes-rail')
    before('bedroom', 'double-bed', 'lego-bed')
    before('kitchen', 'fridge', 'utility-shelving')
    before('bathroom', 'wash-basin', 'laundry-basket')
    before('outside', 'car', 'pine-tree')
  })

  it('puts the pieces that suit several rooms in each of them', () => {
    ;['rug', 'curtain'].forEach((type) => {
      expect(typesOf('living')).toContain(type)
      expect(typesOf('bedroom')).toContain(type)
    })
    expect(typesOf('kitchen')).toContain('washing-machine')
    expect(typesOf('bathroom')).toContain('washing-machine')
  })

  it('keeps each piece out of the rooms it makes no sense in', () => {
    expect(typesOf('bathroom')).not.toContain('sofa')
    expect(typesOf('kitchen')).not.toContain('double-bed')
    expect(typesOf('bedroom')).not.toContain('fridge')
    expect(typesOf('outside')).not.toContain('toilet')
    expect(typesOf('pooja')).not.toContain('car')
  })

  it('keeps the pieces that hang from the wall or the ceiling where they belong', () => {
    FURNITURE_PRESETS.filter((p) => p.mount === 'ceiling').forEach((p) => expect(typesOf('fittings')).toContain(p.type))
    expect(typesOf('fittings')).toContain('split-ac')
    expect(typesOf('kitchen')).toEqual(expect.arrayContaining(['chimney', 'wall-cabinet']))
    expect(typesOf('bathroom')).toEqual(expect.arrayContaining(['geyser', 'mirror-cabinet']))
  })

  it('keeps the people and the outside pieces to their own rows', () => {
    const people = FURNITURE_PRESETS.filter((p) => p.figure).map((p) => p.type)
    expect(typesOf('people')).toEqual(people)
    FURNITURE_ROOMS.filter((r) => r.key !== 'people').forEach((r) => people.forEach((type) => expect(r.types).not.toContain(type)))
    FURNITURE_PRESETS.filter((p) => p.outside).forEach((p) => expect(typesOf('outside')).toContain(p.type))
  })
})

describe('roomPieces', () => {
  it('gives the catalogue entries in the room\'s order, and skips a type the catalogue has not got', () => {
    const some = FURNITURE_PRESETS.filter((p) => ['sofa', 'rug', 'tv-unit'].includes(p.type))
    expect(roomPieces({ types: ['tv-unit', 'nothing-like-it', 'sofa'] }, some).map((p) => p.type)).toEqual(['tv-unit', 'sofa'])
  })
})

describe('which room a plan room is', () => {
  it('knows the names the sample home and the ready-made homes use', () => {
    const key = (name) => roomForName(name)?.key
    expect(key('Living Room')).toBe('living')
    expect(key('Bedroom 1')).toBe('bedroom')
    expect(key('Toilet 2')).toBe('bathroom')
    expect(key('Co. Toilet 3')).toBe('bathroom')
    expect(key('Wash')).toBe('bathroom')
    expect(key('Kitchen')).toBe('kitchen')
    expect(key('Dining')).toBe('dining')
    expect(key('Deck')).toBe('outside')
  })

  it('knows a room by one of its words, in any case', () => {
    const key = (name) => roomForName(name)?.key
    expect(key('Master bedroom')).toBe('bedroom')
    expect(key('MASTER-BEDROOM')).toBe('bedroom')
    expect(key('Kids room')).toBe('bedroom')
    expect(key('living')).toBe('living')
    expect(key('Home office')).toBe('study')
    expect(key('Study')).toBe('study')
    expect(key('Pooja room')).toBe('pooja')
    expect(key('Garden')).toBe('outside')
    expect(key('  guest   room ')).toBe('bedroom')
  })

  it('takes the first room of the list when a name says two (Kitchen Dining)', () => {
    expect(roomForName('Kitchen Dining').key).toBe('kitchen')
  })

  it('says nothing for a name that is no room of the picker, or for no name', () => {
    ;['Passage', 'Store', 'Duct', 'Room 7', '', '   ', null, undefined].forEach((name) => expect(roomForName(name), String(name)).toBeNull())
  })
})

describe('the rows of the picker', () => {
  it('keeps the order of the rooms and marks none when the room is not named after one', () => {
    const rows = pickerRooms(FURNITURE_PRESETS, 'Passage')
    expect(rows.map((r) => r.room.key)).toEqual(FURNITURE_ROOMS.map((r) => r.key))
    expect(rows.some((r) => r.here)).toBe(false)
  })

  it('puts the room the piece is going into first and marks it', () => {
    const rows = pickerRooms(FURNITURE_PRESETS, 'Master bedroom')
    expect(rows[0].room.key).toBe('bedroom')
    expect(rows[0].here).toBe(true)
    expect(rows.filter((r) => r.here)).toHaveLength(1)
    expect(rows.slice(1).map((r) => r.room.key)).toEqual(FURNITURE_ROOMS.map((r) => r.key).filter((key) => key !== 'bedroom'))
  })

  it('leaves out a room that has nothing in it', () => {
    const onlySofa = FURNITURE_PRESETS.filter((p) => p.type === 'sofa')
    expect(pickerRooms(onlySofa).map((r) => r.room.key)).toEqual(['living'])
  })
})
