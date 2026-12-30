import { describe, expect, it } from 'vitest'
import { Color } from 'three'
import { naturalExtras, naturalPaint } from './naturalParts'
import { LIMITS, furnitureLook } from './naturalLook'
import { furnitureKind } from '../constants/furniture'

const modelOf = (type) => furnitureKind(type).model
const dims = { width: 3, height: 4.5, depth: 3 }
const luminance = (hex) => {
  const { r, g, b } = new Color(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const look = furnitureLook('piece-1')

describe('with the look off, nothing is changed', () => {
  it('gives back the very same paint and no extras', () => {
    const base = { color: '#8a5a34' }
    expect(naturalPaint(base, { c: 'wood', s: 'cyl' }, 0, { look: null, seed: 's', type: 'tree' })).toBe(base)
    expect(naturalExtras({ c: 'wood', s: 'cyl', w: 0.1, h: 0.5, d: 0.1, y: 0.2 }, 0, { look: null, seed: 's', type: 'tree', ...dims })).toEqual({ spec: null, scale: null })
  })
})

describe('a piece of furniture', () => {
  it('has each stock-coloured part a hair lighter or darker with the piece, and its own colour left to the piece', () => {
    const wood = naturalPaint({ color: '#8a5a34' }, { c: 'wood', s: 'box' }, 0, { look, seed: 'p', type: 'chair' })
    expect(luminance(wood.color) / luminance('#8a5a34')).toBeCloseTo(look.lum, 1)
    expect(wood.roughness).toBe(look.roughness)
    const body = naturalPaint({ color: '#c9a27a' }, { c: 'body', s: 'box' }, 1, { look, seed: 'p', type: 'chair' })
    expect(body.color).toBe('#c9a27a') // (FurnitureItem has varied it already)
    expect(body.roughness).toBe(look.roughness)
  })

  it('leaves a lit surface alone', () => {
    const base = { color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 0.9 }
    expect(naturalPaint(base, { c: 'glow', s: 'sph' }, 0, { look, seed: 'p', type: 'lamp' })).toBe(base)
  })
})

describe('a tree', () => {
  const parts = modelOf('tree')
  const leaves = parts.filter((p) => p.s === 'sph')
  const base = (part) => ({ color: part.c === 'dim' ? '#4a7a3e' : part.c === 'pale' ? '#8cb07f' : '#5b8e4c' })

  it('has every blob of leaves its own green, always the same for the same tree and not the same in the next tree', () => {
    const greens = (seed) => leaves.map((part, i) => naturalPaint(base(part), part, i, { look, seed, type: 'tree' }).color)
    expect(greens('tree-1')).toEqual(greens('tree-1'))
    expect(greens('tree-1')).not.toEqual(greens('tree-2'))
    expect(new Set(greens('tree-1')).size).toBe(3)
  })

  it('keeps each green a green: lightness within the leaf limit, and the hue turned only a few degrees', () => {
    leaves.forEach((part, i) => {
      for (let n = 0; n < 40; n++) {
        const { color } = naturalPaint({ color: '#5b8e4c' }, part, i, { look: { ...look, lum: 1 }, seed: `t${n}`, type: 'tree' })
        expect(luminance(color) / luminance('#5b8e4c')).toBeGreaterThan(1 - LIMITS.leafLum - 0.03)
        expect(luminance(color) / luminance('#5b8e4c')).toBeLessThan(1 + LIMITS.leafLum + 0.03)
        const a = new Color('#5b8e4c').getHSL({})
        const b = new Color(color).getHSL({})
        expect(Math.abs(b.h - a.h) * 360).toBeLessThan(LIMITS.leafHue + 1.5)
      }
    })
  })

  it('scales each blob a little, on each axis, never beyond the footprint', () => {
    leaves.forEach((part, i) => {
      for (let n = 0; n < 40; n++) {
        const { scale, spec } = naturalExtras(part, i, { look, seed: `t${n}`, type: 'tree', ...dims })
        expect(spec).toBeNull()
        scale.forEach((f) => {
          expect(f).toBeGreaterThanOrEqual(0.94)
          expect(f).toBeLessThanOrEqual(1)
        })
      }
    })
  })

  it('has bark on its trunk, and a plain colour on nothing else', () => {
    const trunk = parts.find((p) => p.c === 'wood')
    const { spec, scale } = naturalExtras(trunk, 0, { look, seed: 't', type: 'tree', ...dims })
    expect(scale).toBeNull()
    expect(spec.plane).toBe(3)
    expect(naturalExtras(leaves[0], 1, { look, seed: 't', type: 'tree', ...dims }).spec).toBeNull()
  })

  it('leaves a car alone: nothing but the piece’s own shade', () => {
    modelOf('car').forEach((part, i) => {
      expect(naturalExtras(part, i, { look, seed: 'c', type: 'car', width: 4.4, height: 1.5, depth: 1.8 })).toEqual({ spec: null, scale: null })
    })
  })
})

describe('a compound wall and a gate', () => {
  it('stains the wall like a wall, with the splash at its foot but not on its cap', () => {
    const wall = modelOf('compound-wall')
    const [body, cap] = wall
    const size = { width: 3, height: 1.5, depth: 0.2 }
    const stainBody = naturalExtras(body, 0, { look, seed: 'w', type: 'compound-wall', ...size })
    const stainCap = naturalExtras(cap, 1, { look, seed: 'w', type: 'compound-wall', ...size })
    expect(stainBody.spec.plane).toBe(0)
    expect(stainBody.spec.band[0]).toBeGreaterThan(0)
    expect(stainBody.spec.scale[0]).toBeCloseTo(body.w * 3)
    expect(stainCap.spec.band).toEqual([0, 0, 0, 0])
  })

  it('stains a gate’s pillars and leaves its bars', () => {
    const gate = modelOf('gate')
    const size = { width: 3, height: 1.8, depth: 0.3 }
    const pillars = gate.filter((p) => p.c === 'brick')
    expect(pillars.length).toBe(2)
    pillars.forEach((part) => expect(naturalExtras(part, 0, { look, seed: 'g', type: 'gate', ...size }).spec).not.toBeNull())
    gate.filter((p) => p.c === 'dim').forEach((part) => expect(naturalExtras(part, 1, { look, seed: 'g', type: 'gate', ...size }).spec).toBeNull())
  })
})
