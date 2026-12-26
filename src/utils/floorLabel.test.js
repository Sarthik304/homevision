// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { drawFloorLabel } from './floorLabel'

afterEach(() => vi.restoreAllMocks())
const COLORS = { background: '#fff', border: '#111', ink: '#111' }

describe('the floor name tag', () => {
  it('is skipped where there is no canvas to draw on', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(drawFloorLabel('Level 1', COLORS)).toBeNull()
  })

  it('is drawn as a pill, wider than it is tall, with the name written in it', () => {
    const ctx = {
      font: '', measureText: vi.fn(() => ({ width: 100 })), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), arc: vi.fn(), closePath: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillText: vi.fn(),
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
    const label = drawFloorLabel('Ground floor', COLORS, 2)
    expect(label.canvas.width).toBe(100 + 48)
    expect(label.canvas.height).toBe(56)
    expect(label.aspect).toBeCloseTo(148 / 56, 6)
    expect(ctx.fillText).toHaveBeenCalledWith('Ground floor', 74, 28 + 1)
    expect(ctx.fill).toHaveBeenCalled()
    expect(ctx.stroke).toHaveBeenCalled()
  })
})
