// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STAIR_TEXTURE_SIZE, TEXTURE_RECIPE, acquireStairTexture, drawStairTexture, heldStairTextures, releaseStairTexture } from './stairTextures'
import { STAIR_FINISHES } from './stairStyle'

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

describe('drawStairTexture', () => {
  it('has a picture for every finish', () => {
    STAIR_FINISHES.forEach((finish) => expect(TEXTURE_RECIPE[finish]).toBeTruthy())
  })

  it('covers the whole square first, then draws the finish on it', () => {
    STAIR_FINISHES.forEach((finish) => {
      const { ctx, calls } = recorder()
      drawStairTexture(ctx, finish)
      expect(rects(calls)[0].slice(1)).toEqual([0, 0, STAIR_TEXTURE_SIZE, STAIR_TEXTURE_SIZE])
      expect(calls.length).toBeGreaterThan(50)
    })
  })

  it('draws grain bands for wood, speckle and pits for concrete, veins for stone and streaks for steel', () => {
    const drawn = (finish) => {
      const { ctx, calls } = recorder()
      drawStairTexture(ctx, finish)
      return calls
    }
    expect(rects(drawn('wood')).length).toBeGreaterThanOrEqual(TEXTURE_RECIPE.wood.grain)
    expect(rects(drawn('concrete')).length).toBeGreaterThan(TEXTURE_RECIPE.concrete.specks)
    expect(drawn('stone').filter(([name]) => name === 'stroke')).toHaveLength(TEXTURE_RECIPE.stone.veins)
    expect(rects(drawn('steel')).length).toBeGreaterThanOrEqual(TEXTURE_RECIPE.steel.streaks)
  })

  it('draws the same finish every time', () => {
    const first = recorder()
    const second = recorder()
    drawStairTexture(first.ctx, 'concrete')
    drawStairTexture(second.ctx, 'concrete')
    expect(first.calls).toEqual(second.calls)
  })

  it('keeps everything inside the tile or wraps it round to the other side, so the tile has no seam', () => {
    STAIR_FINISHES.forEach((finish) => {
      const { ctx, calls } = recorder()
      drawStairTexture(ctx, finish)
      rects(calls).forEach(([, x, y, w, h]) => {
        // (a rectangle may poke out past an edge only by the part that is drawn again on the other side: it is never wholly outside)
        expect(x + w).toBeGreaterThan(0)
        expect(y + h).toBeGreaterThan(0)
        expect(x).toBeLessThan(STAIR_TEXTURE_SIZE + 2)
        expect(y).toBeLessThan(STAIR_TEXTURE_SIZE + 2)
      })
    })
  })

  it('draws nothing for a finish with no picture', () => {
    const { ctx, calls } = recorder()
    drawStairTexture(ctx, 'marble')
    expect(calls).toHaveLength(0)
  })
})

describe('the shared pictures', () => {
  const original = HTMLCanvasElement.prototype.getContext
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = () => recorder().ctx
  })
  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = original
    while (heldStairTextures() > 0) STAIR_FINISHES.forEach(releaseStairTexture)
  })

  it('is one picture for every stair that asks for a finish', () => {
    const a = acquireStairTexture('concrete')
    const b = acquireStairTexture('concrete')
    expect(a).toBe(b)
    expect(a.wrapS).toBeDefined()
    expect(heldStairTextures()).toBe(1)
    expect(acquireStairTexture('stone')).not.toBe(a)
    expect(heldStairTextures()).toBe(2)
  })

  it('is freed when the last stair using it lets go, and not before', () => {
    const texture = acquireStairTexture('steel')
    acquireStairTexture('steel')
    const dispose = vi.spyOn(texture, 'dispose')
    releaseStairTexture('steel')
    expect(dispose).not.toHaveBeenCalled()
    expect(heldStairTextures()).toBe(1)
    releaseStairTexture('steel')
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(heldStairTextures()).toBe(0)
    releaseStairTexture('steel') // (letting go of what is not held is harmless)
    expect(heldStairTextures()).toBe(0)
  })

  it('is a new picture after the old one was freed', () => {
    const first = acquireStairTexture('wood')
    releaseStairTexture('wood')
    expect(acquireStairTexture('wood')).not.toBe(first)
  })

  it('is nothing for a finish with no picture', () => {
    expect(acquireStairTexture('marble')).toBeNull()
    expect(heldStairTextures()).toBe(0)
  })
})

describe('where there is no canvas to draw on', () => {
  it('gives no picture and holds nothing, so the stair is drawn in its colour alone', () => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = () => null
    expect(acquireStairTexture('wood')).toBeNull()
    expect(heldStairTextures()).toBe(0)
    HTMLCanvasElement.prototype.getContext = original
  })
})
