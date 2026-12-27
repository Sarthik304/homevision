// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { BRICKS_ACROSS, BRICK_COURSES, TILES_ACROSS, WALL_PATTERNS, WALL_PATTERN_SIZE, drawWallPattern, drawWallPreview, holdWallTexture, sharedWallTexture, wallTextureHolders } from './wallTextures'
import { WALL_FINISHES } from '../constants/wallFinishes'
import useWallTexture from '../components/3d/useWallTexture'

// a drawing surface that writes down what is drawn on it, with the fill colour it was drawn in (jsdom has no canvas of its own)
function recorder() {
  const rects = []
  const state = { fillStyle: '' }
  const ctx = new Proxy(state, {
    get: (target, key) => {
      if (key in target) return target[key]
      if (key === 'fillRect') return (x, y, w, h) => rects.push({ x, y, w, h, fill: target.fillStyle })
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop() {} })
      return () => {}
    },
    set: (target, key, value) => {
      target[key] = value
      return true
    },
  })
  return { ctx, rects }
}

describe('the wall patterns', () => {
  it('draw something for every pattern a finish names, and say no for one that is not', () => {
    WALL_FINISHES.forEach((f) => {
      const { ctx, rects } = recorder()
      expect(drawWallPattern(ctx, f.pattern)).toBe(true)
      expect(rects.length).toBeGreaterThan(5)
      expect(rects[0]).toMatchObject({ x: 0, y: 0, w: WALL_PATTERN_SIZE, h: WALL_PATTERN_SIZE }) // (it starts by covering the whole square)
    })
    expect(WALL_PATTERNS.sort()).toEqual(WALL_FINISHES.map((f) => f.pattern).sort())
    expect(drawWallPattern(recorder().ctx, 'gold')).toBe(false)
  })

  it('draw the same picture every time, so a wall looks the same each time it is shown', () => {
    const [a, b] = [recorder(), recorder()]
    drawWallPattern(a.ctx, 'stone')
    drawWallPattern(b.ctx, 'stone')
    expect(a.rects).toEqual(b.rects)
  })

  it('lay bricks in courses of the picture\'s height, each course half a brick along from the last', () => {
    const { ctx, rects } = recorder()
    drawWallPattern(ctx, 'brick')
    const bricks = rects.filter((r) => r.w === WALL_PATTERN_SIZE / BRICKS_ACROSS - 3) // (a brick, less its mortar)
    expect(new Set(bricks.map((r) => r.y)).size).toBe(BRICK_COURSES)
    const starts = (course) => bricks.filter((r) => r.y === course * (WALL_PATTERN_SIZE / BRICK_COURSES) + 1.5).map((r) => r.x - 1.5)
    expect(starts(0)).toEqual([-128, 0, 128, 256]) // (the first course starts on the picture's edge: bricks of 128 pixels, one reaching in from each side)
    expect(starts(1)).toEqual([-64, 64, 192, 320]) // (the next is half a brick, 64 pixels, along)
  })

  it('lay small tiles as many across as the picture says, with grout between', () => {
    const { ctx, rects } = recorder()
    drawWallPattern(ctx, 'tiles')
    const tile = WALL_PATTERN_SIZE / TILES_ACROSS
    expect(rects.filter((r) => r.w === tile - 4 && r.h === tile - 4)).toHaveLength(TILES_ACROSS * TILES_ACROSS)
  })

  it('fill the picture with stone courses of different heights that add up to it, so it repeats', () => {
    const { ctx, rects } = recorder()
    drawWallPattern(ctx, 'stone')
    const stones = rects.filter((r) => r.h > 20 && r.w > 20 && r.w < WALL_PATTERN_SIZE)
    const courses = [...new Set(stones.map((r) => r.y))].sort((a, b) => a - b)
    expect(courses).toHaveLength(4)
    // each course's stones end exactly where the picture does
    courses.forEach((y) => {
      const row = stones.filter((r) => r.y === y).sort((a, b) => a.x - b.x)
      expect(row[0].x).toBe(2)
      const last = row[row.length - 1]
      expect(last.x + last.w + 2).toBe(WALL_PATTERN_SIZE)
    })
  })
})

describe('the shared textures', () => {
  beforeEach(() => {
    const { ctx } = recorder()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  })
  afterEach(() => vi.restoreAllMocks())

  it('are one object for each finish however many walls ask, and repeat once per picture (the walls\' coordinates do the sizing)', () => {
    const a = sharedWallTexture('brick')
    expect(a).toBe(sharedWallTexture('brick'))
    expect(a).not.toBe(sharedWallTexture('tiles'))
    expect(a.repeat.toArray()).toEqual([1, 1])
    expect(a.wrapS).toBe(a.wrapT)
    expect(a.anisotropy).toBeLessThanOrEqual(4)
    expect(a.image.width).toBe(256)
  })

  it('are none for plain paint, a finish we do not have, or a browser that gives no canvas', () => {
    expect(sharedWallTexture(null)).toBeNull()
    expect(sharedWallTexture('plain')).toBeNull()
    expect(sharedWallTexture('marble')).toBeNull()
    HTMLCanvasElement.prototype.getContext.mockReturnValue(null)
    expect(sharedWallTexture('wood')).toBeNull() // (and nothing is held for it)
    expect(holdWallTexture('wood')).toBeInstanceOf(Function)
  })

  it('are freed from the graphics card when the last wall using one lets go, and not before', () => {
    const texture = sharedWallTexture('stone')
    const dispose = vi.spyOn(texture, 'dispose')
    const releaseA = holdWallTexture('stone')
    const releaseB = holdWallTexture('stone')
    expect(wallTextureHolders().stone).toBe(2)
    releaseA()
    releaseA() // (a second let-go from the same wall counts for nothing)
    expect(wallTextureHolders().stone).toBe(1)
    expect(dispose).not.toHaveBeenCalled()
    releaseB()
    expect(wallTextureHolders().stone).toBe(0)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(sharedWallTexture('stone')).toBe(texture) // (it is still there for the next wall, and goes back on the card when used)
  })

  it('are held by a wall for as long as it shows its finish, and let go when it changes finish or goes', () => {
    const { result, rerender, unmount } = renderHook(({ kind }) => useWallTexture(kind), { initialProps: { kind: 'plaster' } })
    const plaster = result.current
    expect(plaster).toBe(sharedWallTexture('plaster'))
    expect(wallTextureHolders().plaster).toBe(1)
    rerender({ kind: 'tiles' })
    expect(result.current).toBe(sharedWallTexture('tiles'))
    expect(wallTextureHolders().plaster).toBe(0)
    expect(wallTextureHolders().tiles).toBe(1)
    rerender({ kind: undefined })
    expect(result.current).toBeNull()
    expect(wallTextureHolders().tiles).toBe(0)
    rerender({ kind: 'tiles' })
    unmount()
    expect(wallTextureHolders().tiles).toBe(0)
  })
})

describe('a small picture of a finish', () => {
  it('is the pattern in the wall\'s colour, multiplied, and the colour alone for plain paint', () => {
    const calls = []
    const state = { fillStyle: '', globalCompositeOperation: '' }
    const ctx = new Proxy(state, {
      get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, target.globalCompositeOperation, ...args])),
      set: (target, key, value) => ((target[key] = value), true),
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 44
    expect(drawWallPreview(canvas, 'brick', '#cc8866')).toBe(true)
    expect(calls.find(([name]) => name === 'drawImage')[1]).toBe('multiply')
    expect(state.fillStyle).toBe('#cc8866')
    // laid out at a real scale (100 pixels to the metre): a 45 cm brick picture is 45 pixels, a 40 cm tile picture 40, so they can be compared
    expect(calls.filter(([name]) => name === 'drawImage').map(([, , , x, y, w, h]) => [x, y, w, h])).toEqual([[0, 0, 45, 45], [45, 0, 45, 45], [90, 0, 45, 45]])
    calls.length = 0
    drawWallPreview(canvas, 'tiles', '#ffffff')
    expect(calls.filter(([name]) => name === 'drawImage').map(([, , , x, y, w, h]) => [x, y, w, h])).toEqual([[0, 0, 40, 40], [0, 40, 40, 40], [40, 0, 40, 40], [40, 40, 40, 40], [80, 0, 40, 40], [80, 40, 40, 40]])
    calls.length = 0
    expect(drawWallPreview(canvas, 'plain', '#cc8866')).toBe(true)
    expect(calls.some(([name]) => name === 'drawImage')).toBe(false)
    vi.restoreAllMocks()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(drawWallPreview(canvas, 'brick', '#cc8866')).toBe(false) // (no canvas to draw on: the caller shows the colour)
  })
})
