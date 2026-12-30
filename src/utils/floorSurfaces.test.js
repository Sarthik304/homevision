import { beforeAll, describe, expect, it } from 'vitest'
import { FLOOR_SURFACES, renderFloorSurface } from './floorSurfaces'
import { NEUTRAL_LEVEL } from './surfaceNoise'
import { channelMeans, differingShare, lumaOf, minOf, profiles, sameBytes, seamRatios, spreadOf, tonesIn } from './surfaceTestHelpers'

const KINDS = ['concrete', 'flagstone', 'gravel', 'grass']
const drawn = {}
beforeAll(() => {
  KINDS.forEach((kind) => {
    drawn[kind] = { image: renderFloorSurface(kind), again: renderFloorSurface(kind), other: renderFloorSurface(kind, 424242) }
  })
}, 60000)

describe('the four outdoor floors', () => {
  it('are concrete, flagstone, gravel and lawn, each a picture of 512 pixels covering 2 to 3 m', () => {
    expect(Object.keys(FLOOR_SURFACES).sort()).toEqual([...KINDS].sort())
    KINDS.forEach((kind) => {
      const { image } = drawn[kind]
      expect([image.width, image.height]).toEqual([512, 512])
      expect(image.data).toHaveLength(512 * 512 * 4)
      expect(FLOOR_SURFACES[kind].metres).toBeGreaterThanOrEqual(2)
      expect(FLOOR_SURFACES[kind].metres).toBeLessThanOrEqual(3)
    })
  })

  it('draw the same picture from the same seed, and a different one from another seed', () => {
    KINDS.forEach((kind) => {
      expect(sameBytes(drawn[kind].again.data, drawn[kind].image.data)).toBe(true)
      expect(differingShare(drawn[kind].image, drawn[kind].other)).toBeGreaterThan(0.5)
    })
  })

  it('draw nothing for a kind that is not one of them, even a name every object has', () => {
    ;['wood', 'plain', undefined, '__proto__', 'constructor', 'toString'].forEach((kind) => expect(renderFloorSurface(kind)).toBeNull())
  })

  it('average the neutral level in red, green and blue, so the floor colour a person picks is the colour the floor has on average', () => {
    KINDS.forEach((kind) => {
      channelMeans(drawn[kind].image).forEach((mean) => expect(Math.abs(mean - NEUTRAL_LEVEL)).toBeLessThan(0.1))
      channelMeans(drawn[kind].other).forEach((mean) => expect(Math.abs(mean - NEUTRAL_LEVEL)).toBeLessThan(0.1))
    })
  })

  it('repeat with no seam: the jump where the picture meets itself is no bigger than the steps inside it', () => {
    KINDS.forEach((kind) => {
      const { image } = drawn[kind]
      const { across, down } = seamRatios(lumaOf(image), image.width, image.height)
      expect(across).toBeLessThan(2)
      expect(down).toBeLessThan(2)
    })
  })

  it('are marked and uneven (never flat, never pure white or black)', () => {
    KINDS.forEach((kind) => {
      const { image } = drawn[kind]
      const luma = lumaOf(image)
      expect(spreadOf(luma)).toBeGreaterThan(0.05)
      expect(minOf(luma)).toBeGreaterThan(0.01)
      expect(tonesIn(image, 1)).toBeGreaterThan(40)
    })
  })

  it('draw poured concrete as slabs 1.5 m across with a sawn joint between them, in a different tone each', () => {
    const { image } = drawn.concrete
    const luma = lumaOf(image)
    const { rows, columns } = profiles(luma, image.width, image.height)
    const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
    const around = (list, at) => Math.min(...list.slice(at - 3, at + 4))
    ;[128, 384].forEach((at) => {
      expect(around(columns, at)).toBeLessThan(median(columns) - 0.1) // (a joint is a line across the whole picture)
      expect(around(rows, at)).toBeLessThan(median(rows) - 0.1)
    })
    // the four slabs (their joints are 128 and 384 in, so the picture's own edge is the middle of one), away from their joints, are not all the same grey
    const slab = (x0, x1, y0, y1) => {
      let sum = 0
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += luma[y * 512 + x]
      return sum / ((x1 - x0) * (y1 - y0))
    }
    const tones = [slab(148, 364, 148, 364), slab(404, 492, 148, 364), slab(148, 364, 404, 492), slab(404, 492, 404, 492)]
    expect(spreadOf(tones)).toBeGreaterThan(0.004)
  })

  it('draw flagstone as irregular slabs of different shades over joints, a minority of the picture', () => {
    const { image } = drawn.flagstone
    const luma = lumaOf(image)
    const joints = luma.filter((v) => v < 0.62).length / luma.length
    expect(joints).toBeGreaterThan(0.04)
    expect(joints).toBeLessThan(0.25)
    // the slabs are not one shade: the picture's bright part has real spread
    const bright = luma.filter((v) => v >= 0.62)
    expect(spreadOf(bright)).toBeGreaterThan(0.05)
    // a little colour, not a flat grey: red and blue differ in places
    let colourful = 0
    for (let i = 0; i < luma.length; i += 5) if (Math.abs(image.data[i * 4] - image.data[i * 4 + 2]) > 14) colourful++
    expect(colourful).toBeGreaterThan(300)
  })

  it('draw gravel as a spill of stones in greys and browns with no joints and no long line anywhere', () => {
    const { image } = drawn.gravel
    const luma = lumaOf(image)
    const { rows, columns } = profiles(luma, image.width, image.height)
    expect(spreadOf(rows)).toBeLessThan(0.03)
    expect(spreadOf(columns)).toBeLessThan(0.03)
    // many stones: a lot of small bright-to-dark changes
    let step = 0
    for (let i = 0; i < luma.length - 1; i++) step += Math.abs(luma[i + 1] - luma[i])
    expect(step / luma.length).toBeGreaterThan(0.04)
    // some warm brown stones (red above blue) and some cool grey ones (blue above red), not one colour
    let brown = 0
    let grey = 0
    for (let i = 0; i < luma.length; i++) {
      const d = image.data[i * 4] - image.data[i * 4 + 2]
      if (d > 10) brown++
      else if (d < -10) grey++
    }
    expect(brown / luma.length).toBeGreaterThan(0.05)
    expect(grey / luma.length).toBeGreaterThan(0.05)
  })

  it('draw a lawn of many tones from blue-green to straw, with no stripes, and a few thin places where the soil shows', () => {
    const { image } = drawn.grass
    const luma = lumaOf(image)
    const { rows, columns } = profiles(luma, image.width, image.height)
    expect(spreadOf(rows)).toBeLessThan(0.02) // (no mower stripes)
    expect(spreadOf(columns)).toBeLessThan(0.02)
    // tones: blue-green places (more blue than red) and straw places (more red than blue)
    let bluer = 0
    let strawer = 0
    for (let i = 0; i < luma.length; i++) {
      const d = image.data[i * 4] - image.data[i * 4 + 2]
      if (d < -12) bluer++
      if (d > 40) strawer++
    }
    expect(bluer / luma.length).toBeGreaterThan(0.01)
    expect(strawer / luma.length).toBeGreaterThan(0.01)
    // thin places: brownish, darker pixels grouped together
    let soil = 0
    for (let i = 0; i < luma.length; i++) if (image.data[i * 4] > image.data[i * 4 + 1] + 4 && luma[i] < 0.8) soil++
    expect(soil).toBeGreaterThan(300)
  })
})
