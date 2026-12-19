import { describe, expect, it } from 'vitest'
import { fitView } from './viewFit'

const OPTIONS = { sceneScale: 20, padding: 40, minZoom: 0.25, maxZoom: 3, margin: 40 }

// where a plan-space point lands on screen under a view
const toScreen = (view, px, py) => ({ x: px * view.scale + view.x, y: py * view.scale + view.y })

describe('fitView', () => {
  it('falls back to the default view when there are no rooms or no canvas yet', () => {
    expect(fitView([], { width: 800, height: 600 }, OPTIONS)).toEqual({ scale: 1, x: 0, y: 0 })
    expect(fitView([{ x: 0, y: 0, width: 5, height: 5 }], { width: 0, height: 0 }, OPTIONS)).toEqual({ scale: 1, x: 0, y: 0 })
  })

  it('centers the house on the canvas', () => {
    const rooms = [{ x: 0, y: 0, width: 13.2, height: 8 }]
    const size = { width: 1000, height: 700 }
    const view = fitView(rooms, size, OPTIONS)

    const topLeft = toScreen(view, 40, 40) // padding only: the room sits at plan (0, 0)
    const bottomRight = toScreen(view, 13.2 * 20 + 40, 8 * 20 + 40)
    expect((topLeft.x + bottomRight.x) / 2).toBeCloseTo(500)
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(350)
  })

  it('keeps the whole house inside the canvas margins', () => {
    const rooms = [{ x: -5, y: 2, width: 30, height: 20 }]
    const size = { width: 600, height: 500 }
    const view = fitView(rooms, size, OPTIONS)

    const topLeft = toScreen(view, -5 * 20 + 40, 2 * 20 + 40)
    const bottomRight = toScreen(view, 25 * 20 + 40, 22 * 20 + 40)
    expect(topLeft.x).toBeGreaterThanOrEqual(40 - 1e-6)
    expect(topLeft.y).toBeGreaterThanOrEqual(40 - 1e-6)
    expect(bottomRight.x).toBeLessThanOrEqual(600 - 40 + 1e-6)
    expect(bottomRight.y).toBeLessThanOrEqual(500 - 40 + 1e-6)
  })

  it('zooms in on a small house but never past the max zoom', () => {
    const view = fitView([{ x: 0, y: 0, width: 1, height: 1 }], { width: 1000, height: 700 }, OPTIONS)
    expect(view.scale).toBe(3)
  })

  it('zooms out on a huge house but never past the min zoom', () => {
    const view = fitView([{ x: 0, y: 0, width: 500, height: 500 }], { width: 800, height: 600 }, OPTIONS)
    expect(view.scale).toBe(0.25)
  })
})
