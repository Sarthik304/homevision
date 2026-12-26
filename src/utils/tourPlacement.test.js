import { describe, expect, it } from 'vitest'
import { clipToScreen, overlapArea, placeCard, unionRect } from './tourPlacement'

const laptop = { width: 1366, height: 768 }
const card = { width: 300, height: 170 }
const covers = (placed, target, size = card) => overlapArea({ left: placed.left, top: placed.top, width: size.width, height: size.height }, target)

describe('rect helpers', () => {
  it('finds the overlap of two rects, and none when they only touch or are apart', () => {
    expect(overlapArea({ left: 0, top: 0, width: 10, height: 10 }, { left: 5, top: 5, width: 10, height: 10 })).toBe(25)
    expect(overlapArea({ left: 0, top: 0, width: 10, height: 10 }, { left: 10, top: 0, width: 10, height: 10 })).toBe(0)
    expect(overlapArea({ left: 0, top: 0, width: 10, height: 10 }, { left: 50, top: 50, width: 5, height: 5 })).toBe(0)
  })

  it('joins rects into the smallest one holding them, ignoring missing ones', () => {
    expect(unionRect([{ left: 10, top: 10, width: 20, height: 20 }, null, { left: 100, top: 5, width: 10, height: 10 }])).toEqual({ left: 10, top: 5, width: 100, height: 25 })
    expect(unionRect([null])).toBeNull()
  })

  it('keeps only the part of a rect that is on screen', () => {
    expect(clipToScreen({ left: -20, top: 700, width: 100, height: 200 }, laptop)).toEqual({ left: 0, top: 700, width: 80, height: 68 })
    expect(clipToScreen({ left: 2000, top: 0, width: 10, height: 10 }, laptop)).toBeNull()
  })
})

describe('placeCard', () => {
  it('goes below a control in the top bar, lined up with it, and never on it', () => {
    const target = { left: 176, top: 12, width: 168, height: 34 }
    const placed = placeCard({ target, size: card, viewport: laptop, insets: { top: 0 } })
    expect(placed.placement).toBe('below')
    expect(placed.top).toBeGreaterThan(target.top + target.height)
    expect(covers(placed, target)).toBe(0)
  })

  it('goes to the left of something in the side panel when there is no room below it', () => {
    const target = { left: 1100, top: 700, width: 240, height: 40 }
    const placed = placeCard({ target, size: card, viewport: laptop, order: ['below', 'left', 'above'] })
    expect(placed.placement).toBe('left')
    expect(placed.left + card.width).toBeLessThan(target.left)
  })

  it('takes the first place that leaves the target clear, in the order the step asks for', () => {
    const target = { left: 600, top: 300, width: 100, height: 100 }
    expect(placeCard({ target, size: card, viewport: laptop, order: ['right', 'below'] }).placement).toBe('right')
    expect(placeCard({ target, size: card, viewport: laptop, order: ['above', 'right'] }).placement).toBe('above')
  })

  it('stays inside the screen and clear of the notch and the home bar', () => {
    const target = { left: 0, top: 100, width: 40, height: 40 }
    const placed = placeCard({ target, size: card, viewport: laptop, order: ['below'], insets: { left: 30, bottom: 20 } })
    expect(placed.left).toBeGreaterThanOrEqual(40)
    const docked = placeCard({ target: { left: 500, top: 100, width: 40, height: 40 }, size: card, viewport: laptop, order: ['dock-bottom'], insets: { bottom: 20 } })
    expect(docked.top + card.height).toBeLessThanOrEqual(768 - 20)
  })

  it('on a phone held sideways it docks to a side when there is no room above or below', () => {
    const viewport = { width: 844, height: 390 }
    const target = { left: 360, top: 120, width: 120, height: 120 } // a room in the middle of the plan
    const placed = placeCard({ target, size: { width: 250, height: 190 }, viewport, insets: { top: 42 }, order: ['dock-left', 'dock-right', 'right', 'left'] })
    expect(['dock-left', 'dock-right', 'right', 'left']).toContain(placed.placement)
    expect(placed.overlap).toBe(0)
    expect(covers(placed, target, { width: 250, height: 190 })).toBe(0)
  })

  it('covers as little as it can when nothing leaves the target clear (a target that fills the screen)', () => {
    const viewport = { width: 390, height: 844 }
    const target = { left: 0, top: 56, width: 390, height: 788 }
    const placed = placeCard({ target, size: { width: 360, height: 200 }, viewport, insets: { top: 56 } })
    expect(placed.overlap).toBeGreaterThan(0)
    expect(placed.left).toBeGreaterThanOrEqual(10)
    expect(placed.top + 200).toBeLessThanOrEqual(844 - 10)
  })

  it('docks at the bottom of the screen when it has nothing to point at', () => {
    const placed = placeCard({ target: null, size: card, viewport: laptop })
    expect(placed.placement).toBe('dock-bottom')
    expect(placed.top + card.height).toBeLessThanOrEqual(768)
  })

  it('slides along a side to keep off other controls, when it can', () => {
    const target = { left: 140, top: 165, width: 805, height: 490 } // the whole plan on a laptop
    const tools = { left: 1030, top: 68, width: 46, height: 335 } // the zoom and tool buttons over the plan
    const plain = placeCard({ target, size: card, viewport: laptop, order: ['right', 'below'] })
    expect(overlapArea({ left: plain.left, top: plain.top, width: 300, height: 170 }, tools)).toBeGreaterThan(0) // (centred on the plan, it would sit on them)
    const placed = placeCard({ target, size: card, viewport: laptop, order: ['right', 'below'], avoid: [tools] })
    expect(placed.placement).toBe('right')
    expect(covers(placed, target)).toBe(0)
    expect(covers(placed, tools)).toBe(0)
  })

  it('prefers leaving the target clear to keeping off other controls', () => {
    const target = { left: 600, top: 300, width: 100, height: 100 }
    const everywhere = { left: 0, top: 0, width: 1366, height: 768 }
    const placed = placeCard({ target, size: card, viewport: laptop, order: ['right', 'below'], avoid: [everywhere] })
    expect(placed.overlap).toBe(0)
    expect(covers(placed, target)).toBe(0)
  })
})
