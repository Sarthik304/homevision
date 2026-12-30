import { beforeAll, describe, expect, it } from 'vitest'
import { SIDING_BOARDS, WALL_SURFACES, renderWallSurface } from './wallSurfaces'
import { NEUTRAL_LEVEL } from './surfaceNoise'
import { WALL_FINISHES } from '../constants/wallFinishes'
import { channelMeans, differingShare, lumaOf, minOf, profiles, sameBytes, seamRatios, spreadOf, tonesIn } from './surfaceTestHelpers'

const KINDS = ['siding', 'weathered', 'roughcast', 'concrete']
const drawn = {}
beforeAll(() => {
  KINDS.forEach((kind) => {
    drawn[kind] = { image: renderWallSurface(kind), again: renderWallSurface(kind), other: renderWallSurface(kind, 424242) }
  })
}, 60000)

describe('the four worn wall finishes', () => {
  it('are the finishes that name them, with a picture of 512 or 1024 pixels that covers 2 m or more', () => {
    expect(Object.keys(WALL_SURFACES).sort()).toEqual([...KINDS].sort())
    KINDS.forEach((kind) => {
      const finish = WALL_FINISHES.find((f) => f.pattern === kind)
      const { image } = drawn[kind]
      expect(Math.max(image.width, image.height)).toBeGreaterThanOrEqual(512)
      expect(Math.max(image.width, image.height)).toBeLessThanOrEqual(1024)
      expect(image.data).toHaveLength(image.width * image.height * 4)
      expect(Math.max(...finish.tile)).toBeGreaterThanOrEqual(2)
      // the picture matches the real size it is laid out at (the pixels are square, a few millimetres each)
      const millimetres = [(finish.tile[0] / image.width) * 1000, (finish.tile[1] / image.height) * 1000]
      expect(millimetres[0]).toBeCloseTo(millimetres[1], 6)
      expect(millimetres[0]).toBeGreaterThan(3)
      expect(millimetres[0]).toBeLessThan(6)
    })
  })

  it('draw the same picture from the same seed, and a different one from another seed', () => {
    KINDS.forEach((kind) => {
      expect(sameBytes(drawn[kind].again.data, drawn[kind].image.data)).toBe(true)
      expect(differingShare(drawn[kind].image, drawn[kind].other)).toBeGreaterThan(0.5)
    })
  })

  it('draw nothing for a name that is not one of them, even a name every object has', () => {
    ;['gold', 'brick', undefined, '__proto__', 'constructor', 'toString'].forEach((name) => expect(renderWallSurface(name)).toBeNull())
  })

  it('average the neutral level in red, green and blue, so the wall colour a person picks is the colour the wall has on average', () => {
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
      expect(spreadOf(luma)).toBeGreaterThan(0.035)
      expect(minOf(luma)).toBeGreaterThan(0.01) // no pure black, though there are dark cracks and holes
      expect(tonesIn(image)).toBeGreaterThan(30) // many tones, not a few flat ones
    })
  })

  it('draw lap siding as a stack of boards, each with a shadow under the one above, and no two boards the same tone', () => {
    const { image } = drawn.siding
    const { rows, columns } = profiles(lumaOf(image), image.width, image.height)
    // a shadow line is a row much darker than the rows around it (a stained board is darker all along, which is not a dip)
    const around = (y, reach) => {
      let sum = 0
      for (let d = 5; d <= reach; d++) sum += rows[(y + d) % rows.length] + rows[(y - d + rows.length) % rows.length]
      return sum / (2 * (reach - 4))
    }
    const dark = rows.map((v, y) => around(y, 12) - v > 0.07)
    let runs = 0
    dark.forEach((is, i) => {
      if (is && !dark[(i + rows.length - 1) % rows.length]) runs++
    })
    expect(runs).toBe(SIDING_BOARDS)
    expect(spreadOf(columns)).toBeLessThan(0.02) // (the boards run along: nothing changes much from one side to the other on average)
    // each board its own tone: the light level halfway down each board
    const tones = Array.from({ length: SIDING_BOARDS }, (_, board) => rows.slice(board * 32 + 14, board * 32 + 22).reduce((a, b) => a + b, 0) / 8)
    expect(new Set(tones.map((t) => t.toFixed(2))).size).toBeGreaterThanOrEqual(8) // (a dozen or so different tones among sixteen boards)
    expect(spreadOf(tones)).toBeGreaterThan(0.01)
  })

  it('draw weathered plaster with damp and dirt at the foot of the wall that fade out going up, and match where the picture meets itself', () => {
    const { image } = drawn.weathered
    const { rows } = profiles(lumaOf(image), image.width, image.height)
    const mean = (from, to) => rows.slice(from, to).reduce((a, b) => a + b, 0) / (to - from)
    const metres = (m) => Math.round((m / 4.8) * image.height) // rows are 4.7 mm; the ground is the bottom edge
    const foot = mean(image.height - metres(0.25), image.height)
    const middle = mean(image.height - metres(2.2), image.height - metres(1.4))
    expect(middle - foot).toBeGreaterThan(0.05) // darker at the ground
    expect(Math.abs(rows[0] - rows[image.height - 1])).toBeLessThan(0.03) // the same dirt each side of the edge the picture repeats at
    // warm stains: the foot is browner (more red than blue) than the middle of the wall
    const warmth = (from, to) => {
      let sum = 0
      let count = 0
      for (let y = from; y < to; y++) {
        for (let x = 0; x < image.width; x++) {
          sum += image.data[(y * image.width + x) * 4] - image.data[(y * image.width + x) * 4 + 2]
          count++
        }
      }
      return sum / count / 255
    }
    expect(warmth(image.height - metres(0.25), image.height)).toBeGreaterThan(warmth(image.height - metres(2.2), image.height - metres(1.4)) + 0.01)
  })

  it('draw roughcast as fine stipple with soft blotches and no pattern: lots of fine detail, no big structure', () => {
    const { image } = drawn.roughcast
    const luma = lumaOf(image)
    let step = 0
    for (let i = 0; i < luma.length - 1; i++) step += Math.abs(luma[i + 1] - luma[i])
    expect(step / luma.length).toBeGreaterThan(0.012) // fine detail from pixel to pixel
    const { rows, columns } = profiles(luma, image.width, image.height)
    expect(spreadOf(rows)).toBeLessThan(0.025)
    expect(spreadOf(columns)).toBeLessThan(0.025)
  })

  it('draw bare concrete with formwork joints a panel (1.2 m) apart, and dark tie holes and air holes', () => {
    const { image } = drawn.concrete
    const luma = lumaOf(image)
    const { rows, columns } = profiles(luma, image.width, image.height)
    const around = (list, at) => minOf(list.slice(at - 6, at + 7)) // (the joints wander a few pixels along their length)
    const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
    ;[128, 384].forEach((at) => {
      expect(around(columns, at)).toBeLessThan(median(columns) - 0.02)
      expect(around(rows, at)).toBeLessThan(median(rows) - 0.008)
    })
    const dark = luma.filter((v) => v < 0.6).length
    expect(dark).toBeGreaterThan(40)
    expect(dark).toBeLessThan(luma.length * 0.02)
  })
})
