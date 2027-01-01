import { describe, expect, it } from 'vitest'
import { PAINT_FINISHES, PAINT_FINISH_KEYS, cleanPaintFinish, paintFinishOf, roomPaint } from './paintFinishes'
import { WALL_FINISH_KEYS } from './wallFinishes'
import { PAINT_TEXTURES } from '../utils/paintTextures'

describe('the paint finishes', () => {
  it('are satin, glossy, metallic, velvet, sand, orange peel and stipple, each with a short key and a plain name (matt is the usual paint and is not one of them)', () => {
    expect(PAINT_FINISHES.map((f) => [f.key, f.name])).toEqual([
      ['satin', 'Satin'],
      ['gloss', 'Glossy'],
      ['metallic', 'Metallic'],
      ['velvet', 'Velvet'],
      ['sand', 'Sand'],
      ['peel', 'Orange peel'],
      ['stipple', 'Stipple'],
    ])
    expect(new Set(PAINT_FINISH_KEYS).size).toBe(PAINT_FINISHES.length)
    expect(PAINT_FINISH_KEYS).not.toContain('matt')
    expect(PAINT_FINISH_KEYS).not.toContain('plain')
    PAINT_FINISHES.forEach((f) => expect(f.name.length).toBeLessThanOrEqual(12)) // (one short label each)
  })

  it('never share a key with a wall finish, so a side can be read as one or the other', () => {
    PAINT_FINISH_KEYS.forEach((key) => expect(WALL_FINISH_KEYS).not.toContain(key))
  })

  it('say how shiny they are, and how they take the light only where they need more than a standard material', () => {
    PAINT_FINISHES.forEach((f) => {
      expect(f.roughness).toBeGreaterThan(0)
      expect(f.roughness).toBeLessThanOrEqual(1)
    })
    const byKey = Object.fromEntries(PAINT_FINISHES.map((f) => [f.key, f]))
    expect(byKey.satin.physical).toBeUndefined() // (a softer sheen is only a lower roughness)
    expect(byKey.gloss.clearcoat).toBeGreaterThan(0)
    expect(byKey.gloss.roughness).toBeLessThan(byKey.satin.roughness)
    expect(byKey.satin.roughness).toBeLessThan(1)
    expect(byKey.velvet.sheen).toBeGreaterThan(0)
    expect(PAINT_FINISHES.filter((f) => f.physical).map((f) => f.key)).toEqual(['gloss', 'metallic', 'velvet'])
  })

  it('give the textured ones a picture of bumps we make, at a real size of a few centimetres to a metre', () => {
    const textured = PAINT_FINISHES.filter((f) => f.bump)
    expect(textured.map((f) => f.key)).toEqual(['sand', 'peel', 'stipple'])
    textured.forEach((f) => {
      expect(Object.keys(PAINT_TEXTURES)).toContain(f.bump)
      expect(f.tile).toHaveLength(2)
      f.tile.forEach((metres) => {
        expect(metres).toBeGreaterThan(0.1)
        expect(metres).toBeLessThan(1.5)
      })
      expect(f.bumpScale).toBeGreaterThan(0)
    })
    PAINT_FINISHES.filter((f) => !f.bump).forEach((f) => expect(f.tile).toBeUndefined())
  })

  it('are looked up by key, and anything else is matt paint', () => {
    expect(paintFinishOf('gloss').name).toBe('Glossy')
    ;['matt', 'plain', 'brick', 'Gloss', '', null, undefined, 3, {}].forEach((key) => expect(paintFinishOf(key)).toBeNull())
  })

  it('are kept when saved only as a key we have, and left out otherwise', () => {
    PAINT_FINISH_KEYS.forEach((key) => expect(cleanPaintFinish(key)).toBe(key))
    ;['matt', 'plain', 'chrome', 'Satin', '', 5, null, undefined, true, ['gloss'], { key: 'gloss' }].forEach((value) => expect(cleanPaintFinish(value)).toBeUndefined())
  })

  it('are read from a room by side: the inside, and the outside', () => {
    const room = { wallPaint: 'satin', outerPaint: 'sand' }
    expect(roomPaint(room, 'inside').key).toBe('satin')
    expect(roomPaint(room, 'outside').key).toBe('sand')
    expect(roomPaint({}, 'inside')).toBeNull()
    expect(roomPaint({ wallPaint: 'chrome' }, 'inside')).toBeNull()
    expect(roomPaint(undefined, 'outside')).toBeNull()
  })
})
