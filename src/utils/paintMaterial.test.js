import { describe, expect, it } from 'vitest'
import { Color } from 'three'
import { METALLIC_LIFT, paintMaterialProps } from './paintMaterial'
import { PAINT_FINISHES, paintFinishOf } from '../constants/paintFinishes'

const finish = (key) => paintFinishOf(key)
const BUMPS = { isTexture: true }

describe('what a paint finish does to a wall material', () => {
  it('gives matt paint nothing at all, so the wall is the plain material it has always been', () => {
    expect(paintMaterialProps(null, '#f5f0e6')).toEqual({})
    expect(paintMaterialProps(paintFinishOf('matt'), '#f5f0e6', BUMPS)).toEqual({})
    expect(paintMaterialProps(undefined, '#f5f0e6')).toEqual({})
  })

  it('keeps the wall colour as it is (no colour prop) for every finish but the metallic one', () => {
    PAINT_FINISHES.filter((f) => f.key !== 'metallic').forEach((f) => expect('color' in paintMaterialProps(f, '#336699', BUMPS)).toBe(false))
  })

  it('makes satin a standard material a little shiny, with nothing else', () => {
    expect(paintMaterialProps(finish('satin'), '#ffffff')).toEqual({ roughness: 0.55 })
  })

  it('makes glossy a physical material with a low roughness and a clear coat', () => {
    const props = paintMaterialProps(finish('gloss'), '#ffffff')
    expect(props.physical).toBe(true)
    expect(props.roughness).toBeLessThan(0.3)
    expect(props.clearcoat).toBeGreaterThan(0.5)
    expect(props.clearcoatRoughness).toBeLessThan(0.15)
    expect(props.metalness).toBeUndefined()
  })

  it('makes metallic pearly: a shine in a lighter shade of the paint, a little metal, and the paint lifted to make up for it', () => {
    const props = paintMaterialProps(finish('metallic'), '#336699')
    expect(props.physical).toBe(true)
    expect(props.metalness).toBeGreaterThan(0)
    expect(props.metalness).toBeLessThanOrEqual(0.3) // (more would go dark with no reflections to show)
    const paint = new Color('#336699')
    const shine = new Color(props.specularColor)
    expect(shine.r).toBeGreaterThan(paint.r)
    expect(shine.g).toBeGreaterThan(paint.g)
    expect(shine.b).toBeGreaterThan(paint.b)
    const lifted = new Color(props.color)
    expect(lifted.r).toBeCloseTo(paint.r * METALLIC_LIFT, 1)
    expect(lifted.b).toBeCloseTo(paint.b * METALLIC_LIFT, 1)
    expect(paintMaterialProps(finish('metallic'), '#ffffff').color).toBe('#ffffff') // (white stays white)
  })

  it('makes velvet a physical material, flat, with a sheen in a lighter shade of the paint', () => {
    const props = paintMaterialProps(finish('velvet'), '#7a3b3b')
    expect(props).toMatchObject({ physical: true, roughness: 1, sheen: 1 })
    expect(new Color(props.sheenColor).r).toBeGreaterThan(new Color('#7a3b3b').r)
    expect('clearcoat' in props).toBe(false)
  })

  it('puts the shared bumps on the textured finishes, as a normal map, once they are ready, and stays standard', () => {
    ;['sand', 'peel', 'stipple'].forEach((key) => {
      const props = paintMaterialProps(finish(key), '#ffffff', BUMPS)
      expect(props.normalMap).toBe(BUMPS)
      expect(props.normalScale).toEqual([finish(key).bumpScale, finish(key).bumpScale])
      expect(props.physical).toBeUndefined()
      expect(props.roughness).toBeGreaterThan(0.8) // (paint with a grain is flat)
      expect(paintMaterialProps(finish(key), '#ffffff', null).normalMap).toBeUndefined() // (until the picture is ready the wall is plain)
    })
    expect(paintMaterialProps(finish('gloss'), '#ffffff', BUMPS).normalMap).toBeUndefined() // (a shiny paint has no bumps of its own)
  })
})
