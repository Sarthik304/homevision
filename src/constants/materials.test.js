import { describe, expect, it } from 'vitest'
import { FLOOR_FINISHES, FLOOR_GROUPS, floorFinishOf } from './materials'
import { FLOOR_MATERIAL_KEYS } from './floors'
import { normalizeHex } from '../utils/paintColours'

describe('the named floor finishes', () => {
  it('are each a pattern a floor can have and a real colour, written once', () => {
    expect(FLOOR_FINISHES.length).toBeGreaterThanOrEqual(15)
    FLOOR_FINISHES.forEach((f) => {
      expect(FLOOR_MATERIAL_KEYS).toContain(f.material)
      expect(normalizeHex(f.colour)).toBe(f.colour)
      expect(FLOOR_GROUPS).toContain(f.group)
    })
    expect(new Set(FLOOR_FINISHES.map((f) => f.key)).size).toBe(FLOOR_FINISHES.length)
    expect(new Set(FLOOR_FINISHES.map((f) => f.name)).size).toBe(FLOOR_FINISHES.length)
  })

  it('cover wood shades, tiles, marble, granite and kota, and every group has some', () => {
    const has = (material) => FLOOR_FINISHES.some((f) => f.material === material)
    ;['wood', 'tile', 'marble', 'granite', 'kota', 'carpet'].forEach((m) => expect(has(m)).toBe(true))
    FLOOR_GROUPS.forEach((g) => expect(FLOOR_FINISHES.some((f) => f.group === g)).toBe(true))
    expect(FLOOR_FINISHES.filter((f) => f.material === 'wood').length).toBeGreaterThanOrEqual(4)
  })

  it('have an outdoor group: poured concrete, flagstone, gravel and a lawn, each with a colour that gives it its usual look', () => {
    expect(FLOOR_GROUPS).toContain('Outdoor')
    const outdoor = FLOOR_FINISHES.filter((f) => f.group === 'Outdoor')
    expect(outdoor.map((f) => [f.name, f.material])).toEqual([['Poured concrete', 'concrete'], ['Natural flagstone', 'flagstone'], ['Grey gravel', 'gravel'], ['Green lawn', 'grass']])
    const lawn = outdoor.find((f) => f.material === 'grass').colour
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(lawn.slice(i, i + 2), 16))
    expect(g).toBeGreaterThan(r) // (a lawn colour is green)
    expect(g).toBeGreaterThan(b)
  })

  it('are plain names for materials, with no maker or code made up', () => {
    FLOOR_FINISHES.forEach((f) => {
      expect('brand' in f || 'code' in f).toBe(false)
    })
  })

  it('are recognised on a room only when both the pattern and the colour are theirs', () => {
    const oak = FLOOR_FINISHES.find((f) => f.key === 'light-oak')
    expect(floorFinishOf({ floorMaterial: 'wood', floorColor: oak.colour.toUpperCase() })).toBe(oak)
    expect(floorFinishOf({ floorMaterial: 'tile', floorColor: oak.colour })).toBeUndefined()
    expect(floorFinishOf({ floorMaterial: 'wood', floorColor: '#010101' })).toBeUndefined()
    expect(floorFinishOf({ floorColor: '#c8a882' })).toBeUndefined() // (a plain floor with an old colour is nothing in the list)
    expect(floorFinishOf(undefined)).toBeUndefined()
  })
})
