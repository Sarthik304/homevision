import { describe, expect, it } from 'vitest'
import { Color } from 'three'
import {
  LAWN_SIZE,
  LIMITS,
  MAX_STREAK_WINDOWS,
  PLASTER_SIZE,
  barkSpec,
  canopyScale,
  doorTint,
  draw,
  faceLook,
  floorSpec,
  furnitureLook,
  groundSpec,
  hashSeed,
  kerbTint,
  leafLook,
  makeLawnData,
  makePlasterData,
  parapetSpec,
  partWallSpec,
  roofSpec,
  roomTint,
  textureStats,
  tintHex,
  toned,
  wallSpec,
} from './naturalLook'

const ids = Array.from({ length: 1500 }, (_, i) => `id-${i * 7919}`)
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length
const luminance = (hex) => {
  const { r, g, b } = new Color(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('the seeded draws', () => {
  it('give the same numbers for the same seed, and others for another', () => {
    expect(draw('a', 5)).toEqual(draw('a', 5))
    expect(draw('a', 5)).not.toEqual(draw('b', 5))
    expect(hashSeed('x', 1)).toBe(hashSeed('x', 1))
    expect(hashSeed('x', 1)).not.toBe(hashSeed('x', 2))
    draw('anything', 50).forEach((u) => {
      expect(u).toBeGreaterThanOrEqual(0)
      expect(u).toBeLessThan(1)
    })
  })

  it('never use Math.random', () => {
    const spy = (() => {
      const real = Math.random
      let calls = 0
      Math.random = () => {
        calls += 1
        return real()
      }
      return () => {
        Math.random = real
        return calls
      }
    })()
    furnitureLook('p1')
    wallSpec({ seed: 's', windows: [{ start: 1, end: 2, sill: 1 }], length: 4, side: 1 })
    makePlasterData(64)
    expect(spy()).toBe(0)
  })
})

describe('furniture, doors, rooms and trees vary only a little, and about as much each way', () => {
  const looks = ids.map(furnitureLook)

  it('keeps a piece within +-3 % of light, +-2 degrees of hue, and never rougher than a flat finish', () => {
    looks.forEach(({ lum, hue, roughness }) => {
      expect(Math.abs(lum - 1)).toBeLessThanOrEqual(LIMITS.furnitureLum + 1e-9)
      expect(Math.abs(hue)).toBeLessThanOrEqual(LIMITS.furnitureHue + 1e-9)
      expect(roughness).toBeLessThanOrEqual(1)
      expect(roughness).toBeGreaterThanOrEqual(1 - LIMITS.furnitureRough - 1e-9)
    })
  })

  it('is the same for the same piece and different for another (a row of chairs is not identical)', () => {
    expect(furnitureLook('chair-1')).toEqual(furnitureLook('chair-1'))
    expect(new Set(['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map((id) => furnitureLook(id).lum)).size).toBe(6)
  })

  it('averages out to no change: about as many pieces lighter as darker', () => {
    expect(Math.abs(mean(looks.map((l) => l.lum - 1)))).toBeLessThan(0.002)
    expect(Math.abs(mean(looks.map((l) => l.hue)))).toBeLessThan(0.15)
    const lighter = looks.filter((l) => l.lum > 1).length
    expect(lighter / looks.length).toBeGreaterThan(0.45)
    expect(lighter / looks.length).toBeLessThan(0.55)
  })

  it('keeps each room, door, kerb side, leaf blob and canopy part inside its limit', () => {
    ids.forEach((id) => {
      expect(Math.abs(roomTint(id) - 1)).toBeLessThanOrEqual(LIMITS.roomTint + 1e-9)
      expect(Math.abs(roomTint(id, 'out') - 1)).toBeLessThanOrEqual(LIMITS.roomTint + 1e-9)
      expect(Math.abs(doorTint(id) - 1)).toBeLessThanOrEqual(LIMITS.doorTint + 1e-9)
      expect(Math.abs(kerbTint(id) - 1)).toBeLessThanOrEqual(LIMITS.kerbLum + 1e-9)
      const leaf = leafLook(id, 2)
      expect(Math.abs(leaf.lum - 1)).toBeLessThanOrEqual(LIMITS.leafLum + 1e-9)
      expect(Math.abs(leaf.hue)).toBeLessThanOrEqual(LIMITS.leafHue + 1e-9)
      canopyScale(id, 1).forEach((f) => {
        expect(f).toBeGreaterThanOrEqual(LIMITS.canopyScale[0])
        expect(f).toBeLessThanOrEqual(LIMITS.canopyScale[1]) // (inside the footprint the plan draws)
      })
    })
    expect(roomTint('a')).not.toBe(roomTint('b'))
    expect(roomTint('a', 'in')).not.toBe(roomTint('a', 'out'))
    expect(canopyScale('t', 0)).not.toEqual(canopyScale('t', 1))
  })

  it('lays a surface’s picture from a place of its own, within its limits', () => {
    ids.slice(0, 300).forEach((id) => {
      const { angle, x, y, scale } = faceLook(id)
      expect(angle).toBeGreaterThanOrEqual(0)
      expect(angle).toBeLessThan(Math.PI * 2)
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(scale).toBeGreaterThanOrEqual(0.92)
      expect(scale).toBeLessThanOrEqual(1.08)
      const flat = faceLook(id, { turn: false }) // (bricks and boards keep their grain: shifted along, never turned or lifted)
      expect(flat.angle).toBe(0)
      expect(flat.y).toBe(0)
    })
    expect(faceLook('wall-a')).toEqual(faceLook('wall-a'))
    expect(faceLook('wall-a')).not.toEqual(faceLook('wall-b'))
  })
})

describe('colours', () => {
  it('scales the light of a colour by the factor asked for (about, the hex has 8 bits)', () => {
    ;['#9bc48a', '#c9a27a', '#b8a99a', '#e8e2d8'].forEach((hex) => {
      ;[0.97, 1.03].forEach((factor) => {
        expect(luminance(tintHex(hex, factor)) / luminance(hex)).toBeCloseTo(factor, 1)
      })
    })
  })

  it('leaves a colour as it is for no change, and a switched-off look gives back exactly what it was given', () => {
    expect(tintHex('#808080', 1)).toBe('#808080')
    expect(toned(false, '#abc123', 1.03, 5)).toBe('#abc123')
    expect(toned(true, '#abc123', 1.03, 5)).not.toBe('#abc123')
  })

  it('turns a hue only a little and does not make a colour a different one', () => {
    const before = new Color('#5b8e4c').getHSL({})
    const after = new Color(tintHex('#5b8e4c', 1, LIMITS.leafHue)).getHSL({})
    expect(Math.abs(after.h - before.h) * 360).toBeLessThan(LIMITS.leafHue + 1)
  })
})

describe('the plaster picture', () => {
  const plaster = makePlasterData()
  const stats = textureStats(plaster)

  it('is the size it says, with opaque pixels', () => {
    expect(plaster.size).toBe(PLASTER_SIZE)
    expect(plaster.data.length).toBe(PLASTER_SIZE * PLASTER_SIZE * 4)
    for (let i = 3; i < plaster.data.length; i += 4) expect(plaster.data[i]).toBe(255)
  })

  it('has no average change in any channel (about as many pixels lighter as darker): within 0.2 % of its span', () => {
    stats.forEach(({ mean: m }) => expect(Math.abs(m)).toBeLessThan(0.002))
  })

  it('is soft: a small spread, nothing beyond the ends, and the same for the three channels (grey)', () => {
    stats.forEach(({ std, min, max }) => {
      expect(std).toBeGreaterThan(0.12)
      expect(std).toBeLessThan(0.2)
      expect(min).toBeGreaterThanOrEqual(-0.5)
      expect(max).toBeLessThanOrEqual(0.5)
    })
    for (let i = 0; i < plaster.data.length; i += 4 * 97) {
      expect(plaster.data[i]).toBe(plaster.data[i + 1])
      expect(plaster.data[i]).toBe(plaster.data[i + 2])
    }
  })

  it('is the same every time, so a design always looks the same', () => {
    const again = makePlasterData()
    expect(Buffer.from(again.data).equals(Buffer.from(plaster.data))).toBe(true)
  })

  it('repeats with no seam: the jump across its edge is no bigger than between neighbouring pixels', () => {
    const { size, data } = plaster
    const at = (x, y) => data[(y * size + x) * 4]
    const jump = (xa, xb) => mean(Array.from({ length: size }, (_, y) => Math.abs(at(xa, y) - at(xb, y))))
    const across = Math.max(jump(size - 1, 0), (() => mean(Array.from({ length: size }, (_, x) => Math.abs(at(x, size - 1) - at(x, 0)))))())
    const inside = Math.max(jump(100, 101), jump(180, 181))
    expect(across).toBeLessThan(inside * 1.6 + 1)
  })
})

describe('the lawn picture', () => {
  const lawn = makeLawnData()
  const [red, green, blue] = textureStats(lawn)

  it('is the size it says', () => {
    expect(lawn.size).toBe(LAWN_SIZE)
    expect(lawn.data.length).toBe(LAWN_SIZE * LAWN_SIZE * 4)
  })

  it('leaves the lawn the green that was chosen, on average: no change in any channel', () => {
    ;[red, green, blue].forEach(({ mean: m }) => expect(Math.abs(m)).toBeLessThan(0.002))
  })

  it('varies from blue-green to straw without going wild: red and blue move against each other, each a modest spread', () => {
    ;[red, green, blue].forEach(({ std, min, max }) => {
      expect(std).toBeGreaterThan(0.015)
      expect(std).toBeLessThan(0.15)
      expect(min).toBeGreaterThanOrEqual(-0.5)
      expect(max).toBeLessThanOrEqual(0.5)
    })
    let rb = 0
    for (let i = 0; i < lawn.data.length; i += 4 * 13) rb += (lawn.data[i] / 255 - 0.5 - red.mean) * (lawn.data[i + 2] / 255 - 0.5 - blue.mean)
    expect(rb).toBeLessThan(0)
    expect(blue.std).toBeGreaterThan(green.std * 0.8) // (more in yellow-blue than in brightness, so the greens are different greens)
  })
})

describe('the specs of each surface', () => {
  const windows = Array.from({ length: 9 }, (_, i) => ({ start: i, end: i + 0.8, sill: 0.9 }))

  it('gives a plain wall mottling and a band at its foot, and an outdoor face the rain splash and drips under its windows', () => {
    const spec = wallSpec({ seed: 'r:w:0', side: 1, ground: true, windows, length: 10 })
    expect(spec.amp[0]).toBeCloseTo(LIMITS.wall)
    expect(spec.band[0]).toBeLessThan(0.1)
    expect(spec.band[1]).toBeLessThanOrEqual(0.2) // (scuffs: 0 to 15-20 cm)
    expect(spec.band2[1]).toBeLessThanOrEqual(0.6) // (splash: 0 to 60 cm)
    expect(spec.windows.length).toBe(MAX_STREAK_WINDOWS * 4) // (the first six windows, four numbers each)
    spec.windows.filter((_, i) => i % 4 === 3).forEach((strength) => expect(strength).toBeLessThanOrEqual(0.2))
  })

  it('puts the rain splash on the ground floor only, and no drips on a wall inside a room', () => {
    expect(wallSpec({ seed: 's', side: 1, ground: false, length: 4 }).band2).toEqual([0, 0, 0, 0])
    expect(wallSpec({ seed: 's', side: 0, windows, length: 10 }).windows).toEqual([])
  })

  it('gives a wall with a finish (bricks, tiles...) only a shift along and the foot’s dirt: no mottling, no drips, no turning', () => {
    const spec = wallSpec({ seed: 'r:w:0', finish: true, side: 1, windows, length: 10 })
    expect(spec.amp).toEqual([0, 0, 0])
    expect(spec.shift).toBe(1)
    expect(spec.angle).toBe(0)
    expect(spec.windows).toEqual([])
    expect(spec.band[0]).toBeGreaterThan(0)
  })

  it('lays neighbouring faces differently, and the same face the same', () => {
    const a = wallSpec({ seed: 'r:top:0', side: 1 })
    expect(wallSpec({ seed: 'r:top:0', side: 1 })).toEqual(a)
    expect(wallSpec({ seed: 'r:left:0', side: 1 })).not.toEqual(a)
    expect([a.x, a.y, a.angle]).not.toEqual([wallSpec({ seed: 'r:top:1', side: 1 }).x, wallSpec({ seed: 'r:top:1', side: 1 }).y, wallSpec({ seed: 'r:top:1', side: 1 }).angle])
  })

  it('keeps every strength inside what was asked for', () => {
    const all = [wallSpec({ seed: 'a', side: 1, length: 4 }), floorSpec('room'), roofSpec('roof'), parapetSpec('roof', { period: 3.2, offset: 0.003 }), partWallSpec('p', [3, 1.4, 0.2]), barkSpec('t', 0.28, 2.1)]
    all.slice(0, 5).forEach((spec) => spec.amp.forEach((a) => expect(a).toBeLessThanOrEqual(LIMITS.roof + 1e-9)))
    all.forEach((spec) => {
      expect(spec.band[0]).toBeLessThanOrEqual(0.15)
      expect(spec.size).toBeGreaterThan(0)
    })
    expect(floorSpec('room-a')).not.toEqual(floorSpec('room-b'))
  })

  it('puts no splash on a stretch of wall that does not touch the ground (the cap of a compound wall)', () => {
    expect(partWallSpec('p', [3, 0.1, 0.2], false).band).toEqual([0, 0, 0, 0])
    expect(partWallSpec('p', [3, 1.4, 0.2], true).band[0]).toBeGreaterThan(0)
  })

  it('lays the lawn in the plan’s own coordinates at a size of several metres, with a quiet kind of variation', () => {
    const lawn = groundSpec('lawn', [7, 4])
    expect(lawn.size).toBeGreaterThanOrEqual(6)
    expect(lawn.amp).toEqual([1, 1, 1])
    expect(lawn.detail).toBe(1)
    expect(groundSpec('lawn', [7, 4])).toEqual(lawn)
    expect(groundSpec('lawn', [9, 4]).x).not.toBe(lawn.x)
  })

  it('makes a tile of the plaster wider than 2 m, so it does not repeat in sight', () => {
    expect(wallSpec({ seed: 's', side: 1 }).size).toBeGreaterThan(3.5)
    expect(floorSpec('r').size).toBeGreaterThan(3.5)
  })
})
