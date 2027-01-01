import { describe, expect, it } from 'vitest'
import { DEFAULT_ROOF_MODE, PARAPET_HEIGHT, ROOF_MODES, isRoofMode, roofHiddenBy, roofNote } from './roof'

describe('the ways to look at the roof', () => {
  it('are off, a flat roof and a terrace, in that order, each with a plain label and a few words on hover', () => {
    expect(ROOF_MODES.map((mode) => mode.key)).toEqual(['off', 'roof', 'terrace'])
    expect(ROOF_MODES.map((mode) => mode.label)).toEqual(['Off', 'Flat roof', 'Terrace'])
    ROOF_MODES.forEach((mode) => expect(mode.title.length).toBeGreaterThan(10)) // (and short: what they show is in the Help)
    ROOF_MODES.forEach((mode) => expect(mode.title.length).toBeLessThan(60))
  })

  it('start with the roof off, so the house is open to look into as it has always been', () => {
    expect(DEFAULT_ROOF_MODE).toBe('off')
  })

  it('knows its own names and nothing else', () => {
    ROOF_MODES.forEach((mode) => expect(isRoofMode(mode.key)).toBe(true))
    ;['', 'Terrace', 'flat', null, undefined, 3, {}].forEach((value) => expect(isRoofMode(value)).toBe(false))
  })

  it('has a taller edge wall on a terrace than on a roof', () => {
    expect(PARAPET_HEIGHT.terrace).toBeGreaterThan(PARAPET_HEIGHT.roof)
    expect(PARAPET_HEIGHT.terrace).toBeGreaterThanOrEqual(1) // a terrace needs a wall you cannot fall over
  })
})

describe('roofHiddenBy', () => {
  it('is nothing while the roof is off, whatever else is going on', () => {
    expect(roofHiddenBy({ mode: 'off', lowered: true, someFloors: true })).toBeNull()
  })

  it('is nothing while the walls are full height and every floor is shown', () => {
    expect(roofHiddenBy({ mode: 'roof', lowered: false, someFloors: false })).toBeNull()
    expect(roofHiddenBy({ mode: 'terrace', lowered: false, someFloors: false })).toBeNull()
  })

  it('steps aside for the dollhouse cut, and for looking at only some floors', () => {
    expect(roofHiddenBy({ mode: 'roof', lowered: true, someFloors: false })).toBe('lowered')
    expect(roofHiddenBy({ mode: 'terrace', lowered: false, someFloors: true })).toBe('floors')
    expect(roofHiddenBy({ mode: 'terrace', lowered: true, someFloors: true })).toBe('lowered')
  })

  it('also steps aside while the floors are spread apart, after the other two reasons', () => {
    expect(roofHiddenBy({ mode: 'roof', lowered: false, someFloors: false, spread: true })).toBe('spread')
    expect(roofHiddenBy({ mode: 'terrace', lowered: false, someFloors: true, spread: true })).toBe('floors')
    expect(roofHiddenBy({ mode: 'terrace', lowered: true, someFloors: false, spread: true })).toBe('lowered')
    expect(roofHiddenBy({ mode: 'off', lowered: false, someFloors: false, spread: true })).toBeNull()
    expect(roofHiddenBy({ mode: 'roof', lowered: false, someFloors: false })).toBeNull() // (spread is optional)
  })
})

describe('roofNote', () => {
  it('says in plain words why the roof is not showing', () => {
    expect(roofNote('lowered')).toMatch(/walls are lowered/)
    expect(roofNote('floors')).toMatch(/only some floors/)
    expect(roofNote('spread')).toMatch(/spread apart/)
    ;['lowered', 'floors', 'spread'].forEach((reason) => expect(roofNote(reason).length).toBeLessThan(70)) // (how to bring it back is in the Help)
  })

  it('says nothing when the roof is showing or off', () => {
    expect(roofNote(null)).toBeNull()
    expect(roofNote(undefined)).toBeNull()
  })
})
