// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { PAINT_TEXTURES, PAINT_TEXTURE_SIZE, holdPaintTexture, makePaintData, paintHeights, paintTextureHolders, paintTexturesMade, sharedPaintTexture } from './paintTextures'
import { PAINT_FINISHES } from '../constants/paintFinishes'
import usePaintTexture from '../components/3d/usePaintTexture'

const NAMES = Object.keys(PAINT_TEXTURES)
const SIZE = PAINT_TEXTURE_SIZE

// what each pixel leans towards, as a unit direction [x, y, z]
const normals = ({ data }) => Array.from({ length: data.length / 4 }, (_, i) => [data[i * 4] / 127.5 - 1, data[i * 4 + 1] / 127.5 - 1, data[i * 4 + 2] / 127.5 - 1])

describe('the bumps of the textured paints', () => {
  it('are one picture for each textured finish, and for no other', () => {
    expect(NAMES.sort()).toEqual(PAINT_FINISHES.filter((f) => f.bump).map((f) => f.bump).sort())
    expect(paintHeights('gloss')).toBeNull()
    expect(makePaintData('plaster')).toBeNull()
  })

  it('are made from numbers alone: the same every time, and different from one another', () => {
    NAMES.forEach((name) => expect(Array.from(makePaintData(name).data.slice(0, 2000))).toEqual(Array.from(makePaintData(name).data.slice(0, 2000))))
    expect(Array.from(makePaintData('sand').data.slice(0, 400))).not.toEqual(Array.from(makePaintData('peel').data.slice(0, 400)))
  })

  it('are square RGBA pictures whose pixels all lean upwards, off the wall by a little: no pixel is turned away from the viewer or laid flat', () => {
    NAMES.forEach((name) => {
      const picture = makePaintData(name)
      expect(picture.size).toBe(SIZE)
      expect(picture.data).toHaveLength(SIZE * SIZE * 4)
      normals(picture).forEach(([x, y, z]) => {
        expect(z).toBeGreaterThan(0.3)
        expect(Math.hypot(x, y, z)).toBeGreaterThan(0.97)
        expect(Math.hypot(x, y, z)).toBeLessThan(1.03)
      })
    })
  })

  it('lean as many ways as others, so the wall is no lighter or darker on the whole, and have a visible grain', () => {
    NAMES.forEach((name) => {
      const list = normals(makePaintData(name))
      const mean = (axis) => list.reduce((sum, n) => sum + n[axis], 0) / list.length
      expect(Math.abs(mean(0))).toBeLessThan(0.02)
      expect(Math.abs(mean(1))).toBeLessThan(0.02)
      const lean = list.reduce((sum, [x, y]) => sum + Math.hypot(x, y), 0) / list.length
      expect(lean).toBeGreaterThan(0.05) // (the light can catch it)
      expect(lean).toBeLessThan(0.6) // (and it is paint, not rock)
    })
  })

  it('repeat with no seam: what lies across an edge carries on from the other side', () => {
    NAMES.forEach((name) => {
      const heights = paintHeights(name)
      const at = (x, y) => heights[y * SIZE + x]
      const typical = (step) => {
        let sum = 0
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE - step; x += 7) sum += Math.abs(at(x + step, y) - at(x, y))
        return sum / (SIZE * Math.floor((SIZE - step) / 7))
      }
      const across = (pair) => {
        let sum = 0
        for (let y = 0; y < SIZE; y++) sum += Math.abs(at(pair[0], y) - at(pair[1], y))
        return sum / SIZE
      }
      // the step over the seam (last column to the first) is no bigger than a step anywhere else, give or take
      expect(across([SIZE - 1, 0])).toBeLessThan(typical(1) * 1.6 + 0.01)
      let sideways = 0
      for (let x = 0; x < SIZE; x++) sideways += Math.abs(at(x, SIZE - 1) - at(x, 0))
      expect(sideways / SIZE).toBeLessThan(typical(1) * 1.6 + 0.01)
    })
  })

  it('make the three looks different in size: sand is finer than orange peel, which is finer than stipple', () => {
    // how far along a row the bumps change direction, on average (fewer changes = bigger bumps)
    const changes = (name) => {
      const list = normals(makePaintData(name))
      let count = 0
      for (let y = 0; y < SIZE; y++) for (let x = 1; x < SIZE; x++) if (Math.sign(list[y * SIZE + x][0] - 0) !== Math.sign(list[y * SIZE + x - 1][0] - 0)) count++
      return count
    }
    expect(changes('sand')).toBeGreaterThan(changes('peel'))
    expect(changes('peel')).toBeGreaterThan(changes('stipple'))
  })
})

describe('the shared bumps textures', () => {
  afterEach(() => {
    // (nothing is left holding a texture between tests)
    expect(Object.values(paintTextureHolders()).every((n) => n === 0)).toBe(true)
  })

  it('are one texture for each picture, made when first wanted, and the same one every time', () => {
    const before = paintTexturesMade()
    const a = sharedPaintTexture('sand')
    expect(a).toBe(sharedPaintTexture('sand'))
    expect(sharedPaintTexture('peel')).not.toBe(a)
    expect(paintTexturesMade()).toBeLessThanOrEqual(before + 2)
    expect(sharedPaintTexture('plain')).toBeNull()
    expect(sharedPaintTexture(undefined)).toBeNull()
    expect(sharedPaintTexture('constructor')).toBeNull()
  })

  it('are data, not colour, repeat, and are sharp to the eye when near and fade to flat when far', () => {
    const texture = sharedPaintTexture('stipple')
    expect(texture.colorSpace).toBe('')
    expect(texture.wrapS).toBe(1000) // RepeatWrapping
    expect(texture.wrapT).toBe(1000)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.image.width).toBe(SIZE)
  })

  it('are counted by the walls using them, and let go of (taken off the graphics card) when the last wall stops', () => {
    const texture = sharedPaintTexture('sand')
    let disposed = 0
    texture.addEventListener('dispose', () => disposed++)
    const first = holdPaintTexture('sand')
    const second = holdPaintTexture('sand')
    expect(paintTextureHolders().sand).toBe(2)
    first()
    first() // (letting go twice counts once)
    expect(paintTextureHolders().sand).toBe(1)
    expect(disposed).toBe(0)
    second()
    expect(paintTextureHolders().sand).toBe(0)
    expect(disposed).toBe(1)
    expect(sharedPaintTexture('sand')).toBe(texture) // (still the same texture: it goes back on if a wall wants it again)
    expect(holdPaintTexture('nothing')()).toBeUndefined()
  })

  it('go to a wall through the hook, held while the wall stays and let go when it goes or changes finish', () => {
    const { result, rerender, unmount } = renderHook(({ name }) => usePaintTexture(name), { initialProps: { name: 'peel' } })
    expect(result.current).toBe(sharedPaintTexture('peel'))
    expect(paintTextureHolders().peel).toBe(1)
    rerender({ name: 'sand' })
    expect(result.current).toBe(sharedPaintTexture('sand'))
    expect(paintTextureHolders().peel).toBe(0)
    expect(paintTextureHolders().sand).toBe(1)
    rerender({ name: undefined }) // (matt, or a shiny paint: no bumps)
    expect(result.current).toBeNull()
    expect(paintTextureHolders().sand).toBe(0)
    rerender({ name: 'sand' })
    unmount()
    expect(paintTextureHolders().sand).toBe(0)
  })
})
