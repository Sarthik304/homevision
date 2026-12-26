import { describe, expect, it, vi } from 'vitest'
import { MIN_BOX_SIDE, drawBoxLabel, labelFit } from './furnitureLabel'

describe('labelFit (the plan)', () => {
  it('writes along the longer side, in a size that fits across the box', () => {
    expect(labelFit(60, 20)).toEqual({ length: 60, thickness: 20, size: 12, turn: 0 })
    expect(labelFit(30, 16)).toEqual({ length: 30, thickness: 16, size: 9, turn: 0 })
  })

  it('turns the name to run down a box that is deeper than it is wide', () => {
    expect(labelFit(14, 40)).toEqual({ length: 40, thickness: 14, size: 8, turn: -90 })
  })

  it('writes nothing on a box too small to read it on', () => {
    expect(labelFit(60, 6)).toBeNull()
    expect(labelFit(8, 8)).toBeNull()
  })
})

describe('drawBoxLabel (3D)', () => {
  const fakeCanvas = (textWidth) => {
    const ctx = {
      clearRect: vi.fn(),
      measureText: () => ({ width: textWidth }),
      strokeText: vi.fn(),
      fillText: vi.fn(),
    }
    return { canvas: { getContext: () => ctx }, ctx }
  }

  it('makes the canvas the shape of the box top, and writes the name in the middle, with a halo', () => {
    const { canvas, ctx } = fakeCanvas(100)
    drawBoxLabel(canvas, 'Our sofa', 2, 1)
    expect([canvas.width, canvas.height]).toEqual([256, 128])
    expect(ctx.fillText).toHaveBeenCalledWith('Our sofa', 128, 64)
    expect(ctx.strokeText).toHaveBeenCalledWith('Our sofa', 128, 64)
  })

  it('makes a long name smaller until it fits', () => {
    const { canvas, ctx } = fakeCanvas(1000)
    drawBoxLabel(canvas, 'A very long name for a sofa that we own', 2, 1)
    expect(parseFloat(ctx.font.match(/([\d.]+)px/)?.[1] ?? '0')).toBeLessThan(30)
  })

  it('never makes the canvas thinner than it can be read', () => {
    const { canvas } = fakeCanvas(10)
    drawBoxLabel(canvas, 'Strip', 10, 0.3)
    expect(canvas.height).toBeGreaterThanOrEqual(28)
    expect(MIN_BOX_SIDE).toBeGreaterThan(0)
  })
})
