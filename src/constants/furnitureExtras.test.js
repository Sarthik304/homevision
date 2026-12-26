import { describe, expect, it } from 'vitest'
import { CUSTOM_COLOR, CUSTOM_ITEM, CUSTOM_TYPE, EXTRAS, OUTSIDE_PIECES } from './furnitureExtras'
import { FURNITURE_CATEGORIES, FURNITURE_PRESETS, furnitureKind } from './furniture'

const kind = (type) => furnitureKind(type)

describe('the custom item entry', () => {
  it('is in the list under its own group, as a plain box the person gives a name and size to', () => {
    expect(furnitureKind(CUSTOM_TYPE)).toBe(CUSTOM_ITEM)
    expect(CUSTOM_ITEM).toMatchObject({ label: 'Custom item', category: 'Your own', plan: 'plain', model: 'box', custom: true, color: CUSTOM_COLOR })
    expect(FURNITURE_CATEGORIES[0]).toBe('Your own')
  })
})

describe('people for scale', () => {
  it('are an adult, a taller adult and a child, at the heights people are', () => {
    const people = FURNITURE_PRESETS.filter((p) => p.figure)
    expect(people.map((p) => [p.label, p.height])).toEqual([['Adult', 1.7], ['Tall adult', 1.85], ['Child', 1.1]])
    people.forEach((p) => {
      expect(p.category).toBe('People for scale')
      expect(p.blocks).toBe(false)
      expect(p.outside).toBeUndefined()
      expect(p.width).toBeLessThan(0.6)
    })
  })

  it('stand on the floor, and have a head above their body in the 3D model', () => {
    const adult = kind('person-adult')
    expect(adult.mount).toBeUndefined()
    const head = adult.model.find((part) => part.s === 'sph')
    expect(head.y + head.h / 2).toBeCloseTo(1, 3) // (the top of the head is the top of the figure)
  })
})

describe('what stands outside', () => {
  it('has a car, a two-wheeler, trees, a gate and a compound wall, each marked as standing outside the room', () => {
    expect(OUTSIDE_PIECES.map((p) => p.type)).toEqual(['car', 'two-wheeler', 'tree', 'pine-tree', 'shrub', 'gate', 'compound-wall'])
    OUTSIDE_PIECES.forEach((p) => {
      expect(p.outside).toBe(true)
      expect(p.category).toBe('Outside')
      expect(p.mount).toBeUndefined() // (on the ground)
    })
  })

  it('are sized like the real thing', () => {
    expect(kind('car')).toMatchObject({ width: 4.4, depth: 1.8 })
    expect(kind('two-wheeler').width).toBeGreaterThan(1.5)
    expect(kind('gate').width).toBeGreaterThanOrEqual(2.5)
    expect(kind('compound-wall')).toMatchObject({ depth: 0.2, height: 1.5 })
    expect(kind('tree').height).toBeGreaterThan(3)
  })

  it('are built from a few cheap parts: boxes, cylinders, cones and spheres', () => {
    OUTSIDE_PIECES.forEach((p) => expect(p.model.length).toBeLessThanOrEqual(16))
    expect(kind('pine-tree').model.some((part) => part.s === 'cone')).toBe(true)
    expect(kind('tree').model.some((part) => part.s === 'sph')).toBe(true)
  })

  it('are found by the words people use', () => {
    expect(kind('car').keywords).toContain('parking')
    expect(kind('gate').keywords).toContain('main gate')
  })
})

it('adds exactly the custom item, the people and the outside pieces to the end of the catalogue', () => {
  expect(FURNITURE_PRESETS.slice(-EXTRAS.length)).toEqual(EXTRAS)
  expect(EXTRAS).toHaveLength(1 + 3 + OUTSIDE_PIECES.length)
})
