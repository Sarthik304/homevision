import { describe, expect, it } from 'vitest'
import { seamRatios } from './surfaceTestHelpers'
import { NEUTRAL_LEVEL, centre, fbm, meanOf, noiseField, seeded, signed, stamp, strokePath, toGreyPixels, toPixels, wanderPath, wrap, wrappedGap } from './surfaceNoise'

describe('the seeded random generator', () => {
  it('gives the same numbers for the same seed, different numbers for another, and always from 0 up to 1', () => {
    const [a, b, c] = [seeded(7), seeded(7), seeded(8)]
    const first = Array.from({ length: 20 }, () => a())
    expect(Array.from({ length: 20 }, () => b())).toEqual(first)
    expect(Array.from({ length: 20 }, () => c())).not.toEqual(first)
    first.forEach((n) => {
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThan(1)
    })
  })
})

describe('wrapping', () => {
  it('brings any number back into the picture, and finds the short way between two places across the edge', () => {
    expect(wrap(-1, 10)).toBe(9)
    expect(wrap(23, 10)).toBe(3)
    expect(wrappedGap(1, 9, 10)).toBe(2)
    expect(wrappedGap(9, 1, 10)).toBe(-2)
    expect(wrappedGap(5, 3, 10)).toBe(2)
  })
})

describe('the smooth noise', () => {
  it('is the same for the same seed and different for another', () => {
    const a = noiseField(32, 32, 4, 4, seeded(1))
    expect(noiseField(32, 32, 4, 4, seeded(1))).toEqual(a)
    expect(noiseField(32, 32, 4, 4, seeded(2))).not.toEqual(a)
  })

  it('stays between 0 and 1 and goes smoothly across the picture\'s edges, so it repeats with no seam', () => {
    const [w, h] = [64, 48]
    const noise = noiseField(w, h, 4, 3, seeded(5))
    noise.forEach((v) => {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    })
    // the step from the last column to the first is no bigger than the steps inside the picture
    let inside = 0
    let seam = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w - 1; x++) inside = Math.max(inside, Math.abs(noise[y * w + x + 1] - noise[y * w + x]))
      seam = Math.max(seam, Math.abs(noise[y * w] - noise[y * w + w - 1]))
    }
    expect(seam).toBeLessThanOrEqual(inside + 1e-6)
    let insideDown = 0
    let seamDown = 0
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h - 1; y++) insideDown = Math.max(insideDown, Math.abs(noise[(y + 1) * w + x] - noise[y * w + x]))
      seamDown = Math.max(seamDown, Math.abs(noise[x] - noise[(h - 1) * w + x]))
    }
    expect(seamDown).toBeLessThanOrEqual(insideDown + 1e-6)
  })

  it('makes streaks when there are many more cells down than across', () => {
    const [w, h] = [64, 64]
    const streaks = noiseField(w, h, 2, 40, seeded(3))
    const along = (a, b) => {
      let sum = 0
      for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) sum += Math.abs(streaks[y * w + x + a] - streaks[y * w + x + b])
      return sum
    }
    let across = 0
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) across += Math.abs(streaks[(y + 1) * w + x] - streaks[y * w + x])
    expect(across / (w * h)).toBeGreaterThan(3 * (along(1, 0) / (w * h)))
  })

  it('layers into a field centred near the middle, and signed() makes any field average 0 with a spread of 1', () => {
    const layered = fbm(64, 64, 3, 3, 4, seeded(9))
    expect(meanOf(layered)).toBeGreaterThan(0.35)
    expect(meanOf(layered)).toBeLessThan(0.65)
    const plain = signed(Float32Array.from(layered))
    expect(meanOf(plain)).toBeCloseTo(0, 4)
    expect(Math.sqrt(meanOf(plain.map((v) => v * v)))).toBeCloseTo(1, 3)
  })
})

describe('marks that wrap', () => {
  it('put a soft mark that leaves one edge back in at the other', () => {
    const field = new Float32Array(20 * 20)
    stamp(field, 20, 20, 0, 10, 3, 3, 1)
    expect(field[10 * 20 + 0]).toBeGreaterThan(0.5) // the middle of the mark
    expect(field[10 * 20 + 19]).toBeGreaterThan(0) // the part that went past the left edge
    expect(field[10 * 20 + 10]).toBe(0) // and nothing far away
    const top = new Float32Array(20 * 20)
    stamp(top, 20, 20, 10, 0, 3, 3, 1)
    expect(top[19 * 20 + 10]).toBeGreaterThan(0)
  })

  it('keep the larger value, not the sum, when asked, so overlapping marks do not pile up', () => {
    const piled = new Float32Array(100)
    stamp(piled, 10, 10, 5, 5, 3, 3, 1)
    stamp(piled, 10, 10, 5, 5, 3, 3, 1)
    const kept = new Float32Array(100)
    stamp(kept, 10, 10, 5, 5, 3, 3, 1, true)
    stamp(kept, 10, 10, 5, 5, 3, 3, 1, true)
    expect(piled[55]).toBeCloseTo(2 * kept[55], 6)
  })

  it('draw a wandering path that is not straight, and stroke along it', () => {
    const path = wanderPath(seeded(4), 10, 10, 0, 40, { step: 2, turn: 0.8 })
    expect(path.length).toBeGreaterThan(15)
    const ends = [path[0], path[path.length - 1]]
    expect(Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1])).toBeLessThan(40) // (it bends, so its ends are nearer than its length)
    const field = new Float32Array(64 * 64)
    strokePath(field, 64, 64, path, 1.2, 1)
    expect(field.filter((v) => v > 0.3).length).toBeGreaterThan(20)
  })
})

describe('finishing a drawing', () => {
  it('moves a picture so it averages the neutral level, and keeps it inside 0 to 1', () => {
    const dark = Float32Array.from({ length: 400 }, (_, i) => 0.2 + (i % 7) * 0.02)
    centre(dark)
    expect(meanOf(dark)).toBeCloseTo(NEUTRAL_LEVEL, 2)
    const wide = Float32Array.from({ length: 400 }, (_, i) => (i % 2 ? 1.4 : 0.3))
    centre(wide)
    wide.forEach((v) => {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    })
    expect(meanOf(wide)).toBeGreaterThan(0.8)
  })

  it('gives bytes for a canvas, every channel centred, fully opaque', () => {
    const { width, height, data } = toGreyPixels(8, 8, Float32Array.from({ length: 64 }, (_, i) => 0.4 + (i % 5) * 0.05))
    expect([width, height, data.length]).toEqual([8, 8, 256])
    for (let c = 0; c < 3; c++) {
      let sum = 0
      for (let i = 0; i < 64; i++) sum += data[i * 4 + c]
      expect(sum / 64 / 255).toBeCloseTo(NEUTRAL_LEVEL, 1)
    }
    expect(data[3]).toBe(255)
    const tinted = toPixels(4, 4, new Float32Array(16).fill(0.5), new Float32Array(16).fill(0.7), new Float32Array(16).fill(0.95))
    expect([tinted.data[0], tinted.data[1], tinted.data[2]]).toEqual([tinted.data[0], tinted.data[0], tinted.data[0]]) // (a flat colour tint is taken out: the picked colour is what it averages to)
  })
})

describe('the check for a seam', () => {
  it('passes a picture that wraps and catches one that does not', () => {
    const [w, h] = [64, 64]
    const wraps = noiseField(w, h, 4, 4, seeded(11))
    expect(seamRatios(wraps, w, h).across).toBeLessThan(2)
    expect(seamRatios(wraps, w, h).down).toBeLessThan(2)
    // a ramp from dark on the left to light on the right, and from the top to the bottom, jumps back at the edge
    const ramp = Float32Array.from({ length: w * h }, (_, i) => (i % w) / w + Math.floor(i / w) / h / 2)
    expect(seamRatios(ramp, w, h).across).toBeGreaterThan(20)
    expect(seamRatios(ramp, w, h).down).toBeGreaterThan(20)
  })
})
