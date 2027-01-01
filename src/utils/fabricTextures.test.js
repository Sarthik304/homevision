import { describe, expect, it } from 'vitest'
import { FABRICS, FABRIC_SIZE, fabricTextureHolders, holdFabricTexture, makeCottonData, makePileData, makeQuiltData, makeWeaveData, sharedFabricTexture } from './fabricTextures'
import { SOFT_MATERIALS } from './softMaterials'

const makers = { weave: makeWeaveData, cotton: makeCottonData, quilt: makeQuiltData, pile: makePileData }
const stats = (data) => {
  let sum = 0
  let min = 255
  let max = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i]
    min = Math.min(min, data[i])
    max = Math.max(max, data[i])
  }
  return { mean: sum / (data.length / 4) / 255, min: min / 255, max: max / 255 }
}

describe.each(Object.entries(makers))('the %s cloth picture', (name, make) => {
  const { size, data } = make()
  it('is a square of 4-channel points', () => {
    expect(size).toBe(FABRIC_SIZE)
    expect(data.length).toBe(size * size * 4)
  })
  it('is the same every time', () => {
    expect(Array.from(make().data.slice(0, 400))).toEqual(Array.from(data.slice(0, 400)))
  })
  it('stays close to white on average, so the colour you pick still reads as itself, and has real relief', () => {
    const { mean, min, max } = stats(data)
    expect(mean).toBeGreaterThan(0.85)
    expect(mean).toBeLessThan(0.97)
    expect(max - min).toBeGreaterThan(0.15)
    expect(max).toBeLessThanOrEqual(1)
  })
  it('repeats without a seam: the far edge is as near the near edge as any two neighbours', () => {
    const at = (x, y) => data[(y * size + x) * 4]
    let seam = 0
    let inside = 0
    for (let y = 0; y < size; y++) {
      seam += Math.abs(at(size - 1, y) - at(0, y))
      inside += Math.abs(at(size / 2 - 1, y) - at(size / 2, y))
    }
    expect(seam).toBeLessThan(inside * 2 + size * 6)
  })
})

describe('the shared pictures', () => {
  it('has a picture and a size for every cloth the parts can name', () => {
    Object.values(SOFT_MATERIALS).forEach((m) => expect(FABRICS[m.texture]).toBeTruthy())
  })
  it('makes one picture of each, and takes it off the graphics card when the last part lets go', () => {
    const a = sharedFabricTexture('weave')
    expect(sharedFabricTexture('weave')).toBe(a)
    const releaseA = holdFabricTexture('weave')
    const releaseB = holdFabricTexture('weave')
    expect(fabricTextureHolders().weave).toBe(2)
    releaseA()
    releaseA()
    expect(fabricTextureHolders().weave).toBe(1)
    releaseB()
    expect(fabricTextureHolders().weave).toBe(0)
  })
  it('has nothing for a name it does not know', () => {
    expect(sharedFabricTexture('leather')).toBeNull()
  })
})
