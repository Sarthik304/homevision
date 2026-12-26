import { describe, expect, it } from 'vitest'
import { SLABS_PER_SIDE, TILES_PER_SIDE, WOOD_ROWS, createFloorTexture, drawFloorPattern } from './floorTextures'
import { FLOOR_MATERIALS, floorRoughness } from '../constants/floors'

// a canvas stand-in that just records what is drawn
function recorder() {
  const calls = []
  const ctx = new Proxy(
    {},
    {
      get: (_, name) => (name === 'calls' ? calls : (...args) => calls.push([name, ...args])),
      set: () => true,
    }
  )
  return { ctx, calls }
}
const rects = (calls) => calls.filter(([name]) => name === 'fillRect')

describe('drawFloorPattern', () => {
  it('draws one plank per row segment for wood, in more than one shade', () => {
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'wood')
    // the backing + for every row, up to two plank pieces (joint to wrap)
    expect(rects(calls).length).toBeGreaterThan(1 + WOOD_ROWS)
    expect(rects(calls).length).toBeLessThanOrEqual(1 + WOOD_ROWS * 2)
  })

  it('draws a grid of tiles over grout', () => {
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'tile')
    expect(rects(calls)).toHaveLength(1 + TILES_PER_SIDE * TILES_PER_SIDE)
  })

  it('speckles carpet', () => {
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'carpet')
    expect(rects(calls).length).toBeGreaterThan(1000)
  })

  it('draws the same floor every time', () => {
    const first = recorder()
    const second = recorder()
    drawFloorPattern(first.ctx, 'wood')
    drawFloorPattern(second.ctx, 'wood')
    expect(first.calls).toEqual(second.calls)
  })
})

describe('createFloorTexture', () => {
  it('has nothing to make for a plain floor', () => {
    expect(createFloorTexture('plain', 4, 3)).toBeNull()
    expect(createFloorTexture(undefined, 4, 3)).toBeNull()
  })
})

describe('floor materials', () => {
  it('lists plain first, so a room with no finish stays as it was', () => {
    expect(FLOOR_MATERIALS[0].key).toBe('plain')
  })

  it('makes tiles shinier than wood, and carpet the dullest', () => {
    expect(floorRoughness('tile')).toBeLessThan(floorRoughness('wood'))
    expect(floorRoughness('wood')).toBeLessThan(floorRoughness('carpet'))
    expect(floorRoughness('unknown')).toBe(floorRoughness('plain'))
  })
})

describe('the stone floors', () => {
  const slabs = (calls) => rects(calls).filter(([, , , w]) => w > 100) // (the joint backing and the slabs themselves)

  it.each(['marble', 'granite', 'kota'])('%s is a grid of slabs over joints, the same every time', (kind) => {
    const first = recorder()
    const second = recorder()
    drawFloorPattern(first.ctx, kind)
    drawFloorPattern(second.ctx, kind)
    expect(first.calls).toEqual(second.calls)
    expect(slabs(first.calls)).toHaveLength(1 + SLABS_PER_SIDE * SLABS_PER_SIDE)
  })

  it('keeps everything inside a slab, so the square repeats without a seam', () => {
    ;['marble', 'granite', 'kota'].forEach((kind) => {
      const { ctx, calls } = recorder()
      drawFloorPattern(ctx, kind)
      const drawn = calls.filter(([name]) => name === 'moveTo' || name === 'lineTo')
      drawn.forEach(([, x, y]) => {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(512)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(512)
      })
      // no line reaches the joint between two slabs (a slab is 256 across, and starts 2 in from each joint)
      drawn.forEach(([, x, y]) => {
        ;[x, y].forEach((v) => expect(Math.min(v % 256, 256 - (v % 256))).toBeGreaterThanOrEqual(1.99))
      })
    })
  })

  it('has veins in marble, flecks in granite and layers in kota, and no veins in the others', () => {
    const lines = (kind) => {
      const { ctx, calls } = recorder()
      drawFloorPattern(ctx, kind)
      return calls.filter(([name]) => name === 'stroke').length
    }
    expect(lines('marble')).toBeGreaterThanOrEqual(SLABS_PER_SIDE * SLABS_PER_SIDE * 3)
    expect(lines('granite')).toBe(0)
    expect(lines('kota')).toBe(SLABS_PER_SIDE * SLABS_PER_SIDE * 5)
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'granite')
    expect(rects(calls).length).toBeGreaterThan(5000)
  })

  it('are floors a room can have, with a roughness each', () => {
    ;['marble', 'granite', 'kota'].forEach((kind) => {
      expect(FLOOR_MATERIALS.some((m) => m.key === kind)).toBe(true)
      expect(floorRoughness(kind)).toBeLessThan(floorRoughness('plain'))
    })
  })
})
