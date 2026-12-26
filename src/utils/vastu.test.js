import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { vastuChecks } from './vastu'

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

// a house cut into nine rooms, 4 m each, named for where they are with north up the page (one row of names for each row of the house)
const ninth = (names, doorsOn = {}) =>
  names.flatMap((row, r) => row.map((name, c) => box(r * 3 + c + 1, name, c * 4, r * 4, 4, 4, doorsOn[name] ? { doors: [doorsOn[name]] } : {})))
const HOUSE = [
  ['Toilet', 'Study', 'Pooja'], // the north row, west to east: north-west, north, north-east
  ['Dining', 'Hall', 'Bedroom'],
  ['Master Bedroom', 'Store', 'Kitchen'], // the south row: south-west, south, south-east
]
const MAIN_DOOR = { id: 'main', wall: 'top', offset: 0.5, width: 1, preset: 'main' }
const check = (result, key) => result.checks.find((c) => c.key === key)

describe('vastuChecks needs north', () => {
  it('says nothing and guesses nothing without it', () => {
    const rooms = ninth(HOUSE)
    ;[null, undefined, NaN, 'up'].forEach((north) => expect(vastuChecks(rooms, north)).toEqual({ state: 'needs-north', checks: [] }))
  })

  it('has nothing to check on an empty plan', () => {
    expect(vastuChecks([], 0)).toEqual({ state: 'empty', checks: [] })
  })
})

describe('vastuChecks with north up the page', () => {
  const rooms = ninth(HOUSE, { Pooja: MAIN_DOOR })
  const result = vastuChecks(rooms, 0)

  it('has the five checks, each with a plain word on what the tradition says', () => {
    expect(result.state).toBe('ready')
    expect(result.checks.map((c) => c.key)).toEqual(['kitchen', 'pooja', 'entrance', 'master', 'toilet'])
    result.checks.forEach((c) => {
      expect(c.title).toBeTruthy()
      expect(c.wants).toBeTruthy()
      expect(c.why).toMatch(/^Traditionally/)
    })
  })

  it('matches a kitchen in the south-east, a pooja room in the north-east, a master bedroom in the south-west', () => {
    expect(check(result, 'kitchen')).toMatchObject({ state: 'matches', lines: ['Kitchen is in the south-east.'] })
    expect(check(result, 'pooja')).toMatchObject({ state: 'matches', lines: ['Pooja is in the north-east.'] })
    expect(check(result, 'master')).toMatchObject({ state: 'matches', lines: ['Master Bedroom is in the south-west.'] })
  })

  it('matches a main door that faces north, and a toilet outside the north-east', () => {
    expect(check(result, 'entrance')).toMatchObject({ state: 'matches', lines: ['The main door (Pooja) faces north.'] })
    expect(check(result, 'toilet')).toMatchObject({ state: 'matches', lines: ['Toilet is not in the north-east.'] })
  })

  it('says differs, in neutral words, when they do not', () => {
    const swapped = vastuChecks(
      ninth([
        ['Kitchen', 'Study', 'Toilet'],
        ['Dining', 'Hall', 'Bedroom'],
        ['Pooja', 'Store', 'Master Bedroom'],
      ]),
      0
    )
    expect(check(swapped, 'kitchen').state).toBe('matches') // (north-west is the usual second choice)
    expect(check(swapped, 'pooja')).toMatchObject({ state: 'differs', lines: ['Pooja is in the south-west.'] })
    expect(check(swapped, 'master')).toMatchObject({ state: 'differs', lines: ['Master Bedroom is in the south-east.'] })
    expect(check(swapped, 'toilet')).toMatchObject({ state: 'differs', lines: ['Toilet is in the north-east.'] })
    expect(JSON.stringify(swapped)).not.toMatch(/wrong|bad|unlucky|must |should|inauspicious|dosh|error|fail/i)
  })

  it('puts a room in the centre when its middle is in the middle ninth', () => {
    const middle = ninth([
      ['Store', 'Store', 'Store'],
      ['Store', 'Kitchen', 'Store'],
      ['Store', 'Store', 'Store'],
    ])
    expect(check(vastuChecks(middle, 0), 'kitchen')).toMatchObject({ state: 'differs', lines: ['Kitchen is in the centre of the house.'] })
  })
})

describe('vastuChecks turns with north', () => {
  const rooms = ninth(HOUSE, { Pooja: MAIN_DOOR })

  it('puts the same house the other way round when north points down the page', () => {
    const upsideDown = vastuChecks(rooms, 180)
    expect(check(upsideDown, 'kitchen')).toMatchObject({ state: 'matches', lines: ['Kitchen is in the north-west.'] }) // (the second choice)
    expect(check(upsideDown, 'pooja')).toMatchObject({ state: 'differs', lines: ['Pooja is in the south-west.'] })
    expect(check(upsideDown, 'entrance')).toMatchObject({ state: 'differs', lines: ['The main door (Pooja) faces south.'] })
    expect(check(upsideDown, 'master').lines).toEqual(['Master Bedroom is in the north-east.'])
  })

  it('works for north to the right, and at a slant', () => {
    const right = vastuChecks(rooms, 90) // north is the page's right edge
    expect(check(right, 'pooja').lines).toEqual(['Pooja is in the north-west.']) // (top right on the page is north-west then)
    expect(check(right, 'entrance').lines).toEqual(['The main door (Pooja) faces west.'])
    expect(check(vastuChecks(rooms, 45), 'entrance').lines).toEqual(['The main door (Pooja) faces north-west.'])
  })

  it('does not change the rooms', () => {
    const before = JSON.stringify(rooms)
    vastuChecks(rooms, 77)
    expect(JSON.stringify(rooms)).toBe(before)
  })
})

describe('vastuChecks when the plan cannot be checked', () => {
  it('says what is missing instead of a match or a difference', () => {
    const result = vastuChecks([box(1, 'Bedroom', 0, 0, 4, 4), box(2, 'Hall', 4, 0, 4, 4)], 0)
    result.checks.forEach((c) => expect(c.state).toBe('none'))
    expect(check(result, 'kitchen').lines[0]).toMatch(/no kitchen/i)
    expect(check(result, 'pooja').lines[0]).toMatch(/Name a room Pooja/)
    expect(check(result, 'master').lines[0]).toMatch(/Give one that name/)
    expect(check(result, 'toilet').lines[0]).toMatch(/no toilet/i)
    expect(check(result, 'entrance').lines[0]).toMatch(/No door/)
  })

  it('does not choose the main door when it cannot tell', () => {
    const rooms = [box(1, 'Hall', 0, 0, 4, 4, { doors: [{ id: 'a', wall: 'top', offset: 0.5, width: 1 }, { id: 'b', wall: 'bottom', offset: 0.5, width: 1 }] })]
    const entrance = check(vastuChecks(rooms, 0), 'entrance')
    expect(entrance.state).toBe('none')
    expect(entrance.lines[0]).toMatch(/Change one door.s type to Main door/)
  })

  it('takes the only door to the open as the main door, but not a door to a deck', () => {
    const rooms = [
      box(1, 'Hall', 0, 0, 4, 4, { doors: [{ id: 'to-deck', wall: 'left', offset: 0.5, width: 1 }, { id: 'in', wall: 'bottom', offset: 0.5, width: 1 }] }),
      box(2, 'Deck', -3, 0, 3, 4, { walls: { top: false, bottom: false, left: false, right: false } }),
    ]
    expect(check(vastuChecks(rooms, 0), 'entrance').lines).toEqual(['The main door (Hall) faces south.'])
  })

  it('takes a door marked Main door before any other', () => {
    const rooms = [box(1, 'Hall', 0, 0, 4, 4, { doors: [{ id: 'a', wall: 'top', offset: 0.5, width: 1 }, { id: 'b', wall: 'right', offset: 0.5, width: 1, preset: 'main' }] })]
    expect(check(vastuChecks(rooms, 0), 'entrance').lines).toEqual(['The main door (Hall) faces east.'])
  })

  it('lists the toilets that are in the north-east, or says none of them is', () => {
    const inCorner = vastuChecks(
      ninth([
        ['Study', 'Study', 'Toilet'],
        ['Dining', 'Hall', 'Bedroom'],
        ['Master Bedroom', 'Store', 'Bathroom'],
      ]),
      0
    )
    expect(check(inCorner, 'toilet')).toMatchObject({ state: 'differs', lines: ['Toilet is in the north-east.'] })
    const several = vastuChecks(
      ninth([
        ['Toilet 1', 'Study', 'Pooja'],
        ['Dining', 'Hall', 'Bedroom'],
        ['Master Bedroom', 'Store', 'Toilet 2'],
      ]),
      0
    )
    expect(check(several, 'toilet')).toMatchObject({ state: 'matches', lines: ['None of the 2 (Toilet 1, Toilet 2) is in the north-east.'] })
  })

  it('does not mind a plan whose rooms are all in one place, or have odd names', () => {
    expect(check(vastuChecks([box(1, 'Kitchen', 0, 0, 4, 4)], 0), 'kitchen').lines[0]).toBe('Kitchen is in the centre of the house.')
    expect(() => vastuChecks([box(1, undefined, 0, 0, 4, 4), box(2, 7, 4, 0, 4, 4), box(3, 'Zorg', 8, 0, 4, 4)], 33)).not.toThrow()
  })
})

describe('vastuChecks on the sample and the ready-made homes', () => {
  it('finds the sample home\u2019s main door: the only door that leads out to the open', () => {
    const result = vastuChecks(INITIAL_ROOMS, 0)
    expect(result.state).toBe('ready')
    expect(check(result, 'entrance')).toMatchObject({ state: 'differs', lines: ['The main door (Living Room) faces south.'] })
    expect(check(result, 'toilet').lines.length).toBeGreaterThan(0)
    expect(check(vastuChecks(INITIAL_ROOMS, 180), 'entrance')).toMatchObject({ state: 'matches', lines: ['The main door (Living Room) faces north.'] })
  })

  TEMPLATES.forEach((template) => {
    it(`works on the ${template.title} template at any north`, () => {
      ;[0, 45, 90, 137, 270].forEach((north) => {
        const result = vastuChecks(buildTemplate(template.key), north)
        expect(result.state).toBe('ready')
        expect(check(result, 'entrance').lines[0]).toMatch(/^The main door \(Living Room\) faces /) // (every template's front door is marked)
        result.checks.forEach((c) => expect(['matches', 'differs', 'none']).toContain(c.state))
      })
    })
  })
})
