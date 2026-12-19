import { describe, expect, it } from 'vitest'
import { TILES_PER_SIDE, WOOD_ROWS, createFloorTexture, drawFloorPattern } from './floorTextures'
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
