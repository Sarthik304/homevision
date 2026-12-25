import { describe, expect, it } from 'vitest'
import { METERS_PER_FOOT } from '../utils/units'
import { DOOR_PRESETS, WINDOW_PRESETS, doorFields, isDoorless, presetLabel, presetSize, presetText, windowFields } from './openings'

describe('door and window presets', () => {
  it('have their own names, and sizes in both systems', () => {
    const all = [...DOOR_PRESETS, ...WINDOW_PRESETS]
    expect(new Set(DOOR_PRESETS.map((p) => p.key)).size).toBe(DOOR_PRESETS.length)
    expect(new Set(WINDOW_PRESETS.map((p) => p.key)).size).toBe(WINDOW_PRESETS.length)
    all.forEach((p) => expect(Object.keys(p.metres)).toEqual(Object.keys(p.feet)))
  })

  it('make the main door the widest door and the toilet door the narrowest', () => {
    const widths = Object.fromEntries(DOOR_PRESETS.map((p) => [p.key, presetSize(p, 'm').width]))
    expect(widths.main).toBeGreaterThan(widths.bedroom)
    expect(widths.bedroom).toBeGreaterThan(widths.toilet)
  })

  it('put the French window on the floor and the others at a normal sill height', () => {
    const sills = Object.fromEntries(WINDOW_PRESETS.map((p) => [p.key, presetSize(p, 'm').sill]))
    expect(sills.french).toBe(0)
    expect(sills.sliding).toBeGreaterThan(0.5)
    expect(sills.standard).toBe(0.9)
  })
})

describe('the open doorway', () => {
  it('is the one door kind with no door in it, and is wider than any door', () => {
    expect(DOOR_PRESETS.filter((p) => p.doorless).map((p) => p.key)).toEqual(['open'])
    const widths = DOOR_PRESETS.map((p) => presetSize(p, 'm').width)
    expect(presetSize(DOOR_PRESETS.find((p) => p.key === 'open'), 'm').width).toBe(Math.max(...widths))
  })

  it('is told apart from a door by its kind alone', () => {
    expect(isDoorless({ preset: 'open' })).toBe(true)
    expect(isDoorless({ preset: 'bedroom' })).toBe(false)
    expect(isDoorless({})).toBe(false) // a door made before there were kinds still has its leaf
    expect(isDoorless(undefined)).toBe(false)
  })
})

describe('doorFields and windowFields', () => {
  it('give the metre size on a metre plan and the foot size on the others', () => {
    expect(doorFields('main', 'm')).toEqual({ preset: 'main', width: 1 })
    expect(doorFields('main', 'ft').width).toBeCloseTo(3.5 * METERS_PER_FOOT, 9)
    expect(doorFields('main', 'in').width).toBeCloseTo(3.5 * METERS_PER_FOOT, 9)
    expect(windowFields('french', 'm')).toEqual({ preset: 'french', width: 1.5, height: 2.1, sill: 0 })
    expect(windowFields('sliding', 'ft').height).toBeCloseTo(4 * METERS_PER_FOOT, 9)
  })

  it('give nothing for a name nobody knows, so the plain door or window stands', () => {
    expect(doorFields('nope', 'm')).toEqual({})
    expect(doorFields(undefined, 'm')).toEqual({})
    expect(windowFields({}, 'ft')).toEqual({})
  })
})

describe('presetText and presetLabel', () => {
  it('say the name and the size in whole numbers of the plan unit', () => {
    expect(presetText(DOOR_PRESETS[0], 'ft')).toBe('Main door · 3.5 ft')
    expect(presetText(DOOR_PRESETS[0], 'm')).toBe('Main door · 1 m')
    expect(presetText(WINDOW_PRESETS[1], 'ft', true)).toBe('Sliding window · 6 × 4 ft')
    expect(presetText(WINDOW_PRESETS[2], 'm', true)).toBe('French window · 1.5 × 2.1 m')
  })

  it('name an opening by its preset, and give nothing for one made before there were presets', () => {
    expect(presetLabel(DOOR_PRESETS, { preset: 'toilet' })).toBe('Toilet door')
    expect(presetLabel(DOOR_PRESETS, {})).toBeNull()
    expect(presetLabel(DOOR_PRESETS, { preset: 'gone' })).toBeNull()
  })
})
