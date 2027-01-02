import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from '../constants/furniture'
import { PART_GAP, clashingParts, separateParts } from './partSeparation'

const box = (x, y, z, w, h, d, extra = {}) => ({ s: 'box', x, y, z, w, h, d, c: 'body', ...extra })

describe('separateParts', () => {
  it('leaves a piece whose faces never share a plane as it is (the very same list)', () => {
    const parts = [box(0, 0.25, 0, 1, 0.5, 1), box(0, 0.75, 0, 0.5, 0.5, 0.5)]
    expect(separateParts(parts, 1, 1, 1)).toBe(parts)
  })

  it('puts the later part a hair proud of an earlier one it is flush with', () => {
    // a body, and a door panel whose front face is in exactly the body's front plane
    const body = box(0, 0.5, 0, 1, 1, 1)
    const door = box(0, 0.5, 0.25, 0.5, 0.5, 0.5) // front at z = 0.5, like the body's
    expect(clashingParts([body, door], 1, 1, 1)).not.toEqual([])
    const [, moved] = separateParts([body, door], 1, 1, 1)
    const front = (moved.z + moved.d / 2)
    expect(front - 0.5).toBeCloseTo(PART_GAP, 6)
    expect(moved.z - moved.d / 2).toBeCloseTo(0, 6) // (its back face, inside the body, stays put)
    expect(clashingParts(separateParts([body, door], 1, 1, 1), 1, 1, 1)).toEqual([])
  })

  it('does not touch faces that meet from opposite sides (a shelf resting on a box)', () => {
    const base = box(0, 0.25, 0, 1, 0.5, 1)
    const shelf = box(0, 0.55, 0, 1, 0.1, 1) // its underside is the base's top
    expect(separateParts([base, shelf], 1, 1, 1)).toEqual([base, shelf])
  })

  it('does not touch faces in the same plane that do not overlap', () => {
    const left = box(-0.25, 0.5, 0, 0.5, 1, 1)
    const right = box(0.25, 0.5, 0, 0.5, 1, 1) // they share the side they meet at, but that is a seam, not an overlap
    expect(clashingParts([left, right], 1, 1, 1)).toEqual([])
  })

  it('scales with the piece: the gap is in metres, whatever the size', () => {
    const body = box(0, 0.5, 0, 1, 1, 1)
    const door = box(0, 0.5, 0.25, 0.5, 0.5, 0.5)
    const [, moved] = separateParts([body, door], 2, 2, 2)
    expect((moved.z + moved.d / 2 - 0.5) * 2).toBeCloseTo(PART_GAP, 6)
  })

  it('takes a part turned a quarter turn by its world size, and leaves other turns be', () => {
    const body = box(0, 0.5, 0, 1, 1, 0.5)
    const turned = box(0, 0.5, 0, 0.5, 1, 1, { ry: 90 }) // a quarter turn: 0.5 across x (its depth), 1 along z (its width)
    expect(clashingParts([body, turned], 1, 1, 1).length).toBeGreaterThan(0)
    const slanted = box(0, 0.5, 0, 0.5, 1, 1, { ry: 30 })
    expect(separateParts([body, slanted], 1, 1, 1)).toEqual([body, slanted])
  })

  it('gives an upright cylinder\'s top the same care as a box\'s', () => {
    const base = box(0, 0.25, 0, 1, 0.5, 1)
    const drum = { s: 'cyl', x: 0, y: 0.25, z: 0, w: 0.5, h: 0.5, d: 0.5, c: 'body' } // its top is level with the base's top
    const [, moved] = separateParts([base, drum], 1, 1, 1)
    expect(moved.y + moved.h / 2 - 0.5).toBeCloseTo(PART_GAP, 6)
  })
})

describe('the catalogue', () => {
  const modelled = FURNITURE_PRESETS.filter((preset) => Array.isArray(preset.model))

  it('has pieces built of parts to look at', () => {
    expect(modelled.length).toBeGreaterThan(40)
  })

  it.each(modelled.map((preset) => [preset.type, preset]))('%s has no two faces in one plane, at its own size and stretched', (type, preset) => {
    for (const [sx, sy, sz] of [[1, 1, 1], [1.7, 0.8, 1.3], [0.6, 1.4, 0.9]]) {
      const width = preset.width * sx
      const height = preset.height * sy
      const depth = preset.depth * sz
      const placed = separateParts(preset.model, width, height, depth)
      expect(clashingParts(placed, width, height, depth)).toEqual([])
    }
  })
})
