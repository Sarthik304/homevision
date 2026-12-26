import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { NOT_COVERED, coverage, leftSentence, priceEstimate, rateOf } from './costEstimate'
import { emptyRates, rateFromShown, withRate } from './costRates'
import { OTHER_FURNITURE, roomQuantities } from './roomQuantities'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 5, height: 4, shape: 'rect', walls: { ...WALLS }, wallColors: {}, wallColor: '#f5f0eb', floorColor: '#c8a882', doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const piece = (id, type) => ({ id, type, label: type, x: 0, y: 0, width: 1, depth: 1, height: 1, rotation: 0 })
const rates = (entries, extra = {}) => ({ ...emptyRates(), ...extra, rates: Object.fromEntries(Object.entries(entries).map(([key, [low, high]]) => [key, { low, high }])) })
const price = (rooms, settings, unit = 'm') => priceEstimate(roomQuantities(rooms), settings, unit)
const line = (estimate, name, key) => estimate.rooms.find((r) => r.name === name).lines.find((l) => l.key === key)

describe('with no rates typed', () => {
  const estimate = price(INITIAL_ROOMS, emptyRates(), 'ft')

  it('only counts: nothing is priced, and there is no range', () => {
    expect(estimate.any).toBe(false)
    expect(estimate.low).toBeNull()
    expect(estimate.high).toBeNull()
    estimate.rooms.forEach((r) => {
      expect(r.low).toBeNull()
      expect(r.high).toBeNull()
      r.lines.forEach((l) => expect([l.low, l.high, l.rateLow, l.rateHigh]).toEqual([null, null, null, null]))
    })
  })

  it('still says what is in each room, in the unit of the plan', () => {
    const living = estimate.rooms.find((r) => /living/i.test(r.name))
    expect(living.summary).toMatch(/sq ft of floor/)
    expect(living.lines[0].shown).toMatch(/sq ft$/)
    expect(estimate.rooms.every((r) => r.summary.length > 0)).toBe(true)
  })

  it('leaves out everything it counted, and says so', () => {
    expect(estimate.left).toHaveLength(estimate.categories.length)
    expect(leftSentence(estimate)).toMatch(/no rate/)
    expect(coverage(estimate).covered).toEqual([])
    expect(coverage(estimate).left.length).toBeGreaterThan(3)
  })
})

describe('the range', () => {
  const hall = room()

  it('is the amount times the low rate, and times the high rate', () => {
    const estimate = price([hall], rates({ paintIn: [10, 14] }))
    const painted = line(estimate, 'Hall', 'paintIn')
    expect(painted.low).toBe(Math.round(painted.raw * 10))
    expect(painted.high).toBe(Math.round(painted.raw * 14))
    expect(estimate.low).toBe(painted.low)
    expect(estimate.high).toBe(painted.high)
    expect(estimate.high).toBeGreaterThan(estimate.low)
  })

  it('is one figure when only one rate is typed, in either box', () => {
    ;[[10, null], [null, 10], [10, 10]].forEach(([low, high]) => {
      const estimate = price([hall], rates({ paintIn: [low, high] }))
      expect(estimate.low).toBe(estimate.high)
      expect(estimate.low).toBe(Math.round(line(estimate, 'Hall', 'paintIn').raw * 10))
    })
  })

  it('runs from low to high even when the rates were typed the wrong way round', () => {
    const estimate = price([hall], rates({ paintIn: [14, 10] }))
    const painted = line(estimate, 'Hall', 'paintIn')
    expect(painted.low).toBe(Math.round(painted.raw * 10))
    expect(painted.high).toBe(Math.round(painted.raw * 14))
    expect(painted.rateLow).toBeLessThan(painted.rateHigh)
  })

  it('counts a rate of nothing as a price (it is free, or already paid for), not as no rate', () => {
    const estimate = price([hall], rates({ paintIn: [0, 0] }))
    expect(estimate.any).toBe(true)
    expect(estimate.low).toBe(0)
    expect(line(estimate, 'Hall', 'paintIn').low).toBe(0)
    expect(estimate.left.map((c) => c.key)).not.toContain('paintIn')
  })

  it('rounds every line to a whole unit of money, so what is on the page adds up', () => {
    // 20 m of wall to the height of 3 gives amounts with decimals: every line is a whole number, and the sums are exact
    const estimate = price(buildTemplate('2bhk'), rates({ 'floor:plain': [13.37, 17.77], paintIn: [9.99, 12.49], paintOut: [8.5, 9.5], brick: [101.1, 121.9], 'door:bedroom': [4999.5, 5999.5], 'window:standard': [2500.25, 3000.75], 'furn:bed': [10000, 12000] }))
    estimate.rooms.forEach((r) => {
      r.lines.filter((l) => l.low !== null).forEach((l) => {
        expect(Number.isInteger(l.low) && Number.isInteger(l.high)).toBe(true)
      })
      expect(r.low).toBe(r.lines.reduce((sum, l) => sum + (l.low ?? 0), 0))
      expect(r.high).toBe(r.lines.reduce((sum, l) => sum + (l.high ?? 0), 0))
    })
    expect(estimate.low).toBe(estimate.rooms.reduce((sum, r) => sum + (r.low ?? 0), 0))
    expect(estimate.high).toBe(estimate.rooms.reduce((sum, r) => sum + (r.high ?? 0), 0))
    expect(estimate.categories.reduce((sum, c) => sum + (c.low ?? 0), 0)).toBe(estimate.low)
    expect(estimate.high).toBeGreaterThan(estimate.low)
  })

  it('rounds half up, and never to a negative or a not-a-number', () => {
    // a 5 x 4 hall: carpet area (5 - 0.23) x (4 - 0.23) = 17.9829 m2
    const estimate = price([hall], rates({ 'floor:plain': [0.5, 0.0001] }))
    const floor = line(estimate, 'Hall', 'floor:plain')
    expect(floor.low).toBe(Math.round(17.9829 * 0.0001))
    expect(floor.high).toBe(Math.round(17.9829 * 0.5))
    estimate.rooms.forEach((r) => r.lines.forEach((l) => l.low !== null && expect(l.low >= 0 && Number.isFinite(l.high)).toBe(true)))
  })
})

describe('what is left out', () => {
  it('keeps what has no rate out of the figure, and says what it is', () => {
    const estimate = price([room({ furniture: [piece('a', 'bed')] })], rates({ paintIn: [10, 14] }))
    expect(estimate.any).toBe(true)
    expect(estimate.left.map((c) => c.key)).toEqual(expect.arrayContaining(['floor:plain', 'paintOut', 'brick', 'furn:bed']))
    expect(line(estimate, 'Hall', 'furn:bed').low).toBeNull()
    expect(estimate.low).toBe(line(estimate, 'Hall', 'paintIn').low)
    expect(leftSentence(estimate)).toMatch(/only what has a rate: 4 kinds of thing counted in the plan have no rate/)
  })

  it('says everything is in it when every kind has a rate', () => {
    const estimate = price([room()], rates({ 'floor:plain': [1, 2], paintIn: [1, 2], paintOut: [1, 2], brick: [1, 2] }))
    expect(estimate.left).toEqual([])
    expect(leftSentence(estimate)).toBe('It covers everything counted in the plan.')
  })

  it('has a room with nothing priced show no figure, not nothing', () => {
    const estimate = price([room(), room({ id: 2, name: 'Deck', x: 5, walls: { top: false, bottom: false, left: false, right: false } })], rates({ 'floor:plain': [1, 2], paintIn: [1, 2] }))
    expect(estimate.rooms.find((r) => r.name === 'Hall').low).toBeGreaterThan(0)
    expect(estimate.rooms.find((r) => r.name === 'Deck').low).toBe(line(estimate, 'Deck', 'floor:plain').low)
  })
})

describe('furniture', () => {
  const home = [room({ furniture: [piece('a', 'bed'), piece('b', 'bed'), piece('c', 'sofa'), piece('d', 'something-new')] })]

  it('is priced by its kind, each piece at its rate', () => {
    const estimate = price(home, rates({ 'furn:bed': [10000, 12000], 'furn:sofa': [20000, 25000] }))
    expect(line(estimate, 'Hall', 'furn:bed')).toMatchObject({ raw: 2, low: 20000, high: 24000 })
    expect(line(estimate, 'Hall', 'furn:sofa')).toMatchObject({ raw: 1, low: 20000, high: 25000 })
    expect(line(estimate, 'Hall', OTHER_FURNITURE).low).toBeNull()
  })

  it('takes the "all other furniture" rate for a kind with no rate of its own, and for a kind nobody knows', () => {
    const estimate = price(home, rates({ 'furn:bed': [10000, 12000], [OTHER_FURNITURE]: [3000, 4000] }))
    expect(line(estimate, 'Hall', 'furn:bed')).toMatchObject({ low: 20000, high: 24000, via: '' }) // (its own rate wins)
    expect(line(estimate, 'Hall', 'furn:sofa')).toMatchObject({ low: 3000, high: 4000, via: 'other' })
    expect(line(estimate, 'Hall', OTHER_FURNITURE)).toMatchObject({ low: 3000, high: 4000 })
  })

  it('does not let the "all other" rate price a floor, a door or anything that is not furniture', () => {
    const estimate = price([room({ doors: [{ id: 'a', wall: 'top', offset: 0.5, width: 1, preset: 'main' }] })], rates({ [OTHER_FURNITURE]: [3000, 4000] }))
    expect(estimate.any).toBe(false)
    expect(rateOf('door:main', { [OTHER_FURNITURE]: { low: 1, high: 2 } })).toBeNull()
    expect(rateOf('furn:bed', { [OTHER_FURNITURE]: { low: 1, high: 2 } })).toEqual({ low: 1, high: 2, own: false })
  })
})

describe('the unit never changes the money', () => {
  const rooms = buildTemplate('3bhk')
  const FLOOR = roomQuantities(rooms).categories.find((c) => c.group === 'floors').key // (the finish of its first floor)
  // the rate is typed per sq ft: 85 for the floor, 22 inside and 18 outside to paint, 140 for walls, 6500 a door
  const kept = (unit) => ({ ...emptyRates(), rates: { [FLOOR]: { low: rateFromShown('area', 85, unit), high: rateFromShown('area', 95, unit) }, paintIn: { low: rateFromShown('area', 22, unit), high: null }, paintOut: { low: null, high: rateFromShown('area', 18, unit) }, brick: { low: rateFromShown('area', 140, unit), high: rateFromShown('area', 150, unit) }, 'door:bedroom': { low: 6500, high: 7000 } } })

  it('gives the same total whichever unit the plan is in, the rate typed in the unit shown', () => {
    // typing the same rate in feet or in metres means different numbers (85 a sq ft is about 915 a m2), so the stored rate is made from each
    const inFeet = price(rooms, kept('ft'), 'ft')
    const stored = kept('ft')
    ;['m', 'yd', 'in', 'ft'].forEach((unit) => {
      const estimate = price(rooms, stored, unit)
      expect(estimate.low).toBe(inFeet.low)
      expect(estimate.high).toBe(inFeet.high)
      estimate.rooms.forEach((r, i) => expect([r.low, r.high]).toEqual([inFeet.rooms[i].low, inFeet.rooms[i].high]))
    })
  })

  it('shows each rate in the unit of the plan, a plan in inches in square feet', () => {
    const stored = kept('ft')
    const floor = (unit) => price(rooms, stored, unit).categories.find((c) => c.key === FLOOR)
    expect(floor('ft')).toMatchObject({ rateLow: 85, rateHigh: 95, unitLabel: 'sq ft' })
    expect(floor('in')).toMatchObject({ rateLow: 85, rateHigh: 95, unitLabel: 'sq ft' })
    expect(floor('m').rateLow).toBeCloseTo(914.9, 1)
    expect(floor('m').unitLabel).toBe('m\u00b2')
    expect(floor('yd').rateLow).toBeCloseTo(765, 0)
  })

  it('does not change a rate per piece', () => {
    ;['m', 'yd', 'ft', 'in'].forEach((unit) => expect(price(rooms, kept('ft'), unit).categories.find((c) => c.key === 'door:bedroom')).toMatchObject({ rateLow: 6500, rateHigh: 7000 }))
  })
})

describe('the sample home and the ready-made homes', () => {
  const homes = [['the sample home', () => INITIAL_ROOMS], ...TEMPLATES.map((t) => [`the ${t.title} home`, () => buildTemplate(t.key)])]

  it.each(homes)('%s: with a rate for everything, the rooms add up to the home and the range is in order', (name, make) => {
    const counts = roomQuantities(make())
    // a rate for every kind counted (the first for its low, a little more for its high)
    const everything = rates(Object.fromEntries(counts.categories.map((c, i) => [c.key, [rateFromShown(c.measure, 10 + i, 'ft'), rateFromShown(c.measure, 12 + i, 'ft')]])))
    const estimate = priceEstimate(counts, everything, 'ft')
    expect(estimate.left).toEqual([])
    expect(estimate.low).toBeGreaterThan(0)
    expect(estimate.high).toBeGreaterThan(estimate.low)
    expect(estimate.low).toBe(estimate.rooms.reduce((sum, r) => sum + r.low, 0))
    expect(estimate.high).toBe(estimate.rooms.reduce((sum, r) => sum + r.high, 0))
    expect(estimate.categories.reduce((sum, c) => sum + c.low, 0)).toBe(estimate.low)
    estimate.rooms.forEach((r) => expect(r.low).toBeLessThanOrEqual(r.high))
  })

  it.each(homes)('%s: one rate typed prices only what it is for', (name, make) => {
    const estimate = price(make(), rates({ paintIn: [10, 10] }), 'ft')
    const painted = estimate.categories.find((c) => c.key === 'paintIn')
    expect(estimate.low).toBe(painted.low)
    expect(estimate.low).toBe(estimate.high)
    expect(estimate.left).toHaveLength(estimate.categories.length - 1)
  })
})

describe('inclusions and exclusions', () => {
  it('says what is covered, from what was counted and priced, and what has no rate', () => {
    const estimate = price([room({ floorMaterial: 'marble', doors: [{ id: 'a', wall: 'top', offset: 0.5, width: 1, preset: 'main' }], furniture: [piece('a', 'bed')] })], rates({ 'floor:marble': [100, 120], 'door:main': [8000, 9000] }), 'm')
    const { covered, left, notCovered } = coverage(estimate)
    expect(covered.map((c) => c.title)).toEqual(['Floors', 'Doors'])
    expect(covered[0].text).toMatch(/^Marble floor \(17\.98 m\u00b2\)$/)
    expect(covered[1].text).toBe('Main door \u00d71')
    expect(left.map((c) => c.title)).toEqual(['Walls and paint', 'Furniture and fittings'])
    expect(left[0].text).toMatch(/Inside paint/)
    expect(notCovered).toBe(NOT_COVERED)
  })

  it('always says what it leaves out, in plain words', () => {
    const text = NOT_COVERED.join(' ')
    ;[/land/i, /approvals/i, /fees of an architect/i, /electrical and plumbing/i, /labour/i, /tax/i, /waste/i].forEach((word) => expect(text).toMatch(word))
    expect(NOT_COVERED.every((line) => line.endsWith('.'))).toBe(true)
  })

  it('keeps a long list short', () => {
    const many = roomQuantities(buildTemplate('4bhk'))
    const estimate = priceEstimate(many, emptyRates(), 'ft')
    coverage(estimate).left.forEach((c) => expect(c.text.split(', ').length).toBeLessThanOrEqual(4))
    expect(coverage(estimate).left.some((c) => / and \d+ more$/.test(c.text))).toBe(true)
  })
})

describe('an empty plan', () => {
  it('is empty, with nothing to price', () => {
    const estimate = price([], withRate(emptyRates(), 'paintIn', 'low', 5))
    expect(estimate).toMatchObject({ empty: true, any: false, low: null, high: null, rooms: [], categories: [], left: [] })
  })
})
