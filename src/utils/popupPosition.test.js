import { describe, expect, it } from 'vitest'
import { placePopup, scrollablePopupStyle } from './popupPosition'

const container = { width: 800, height: 600 }
const size = { width: 200, height: 300 }

describe('placePopup', () => {
  it('leaves a popup where it was asked for when it fits', () => {
    expect(placePopup({ x: 100, y: 120 }, size, container)).toEqual({ x: 100, y: 120 })
  })

  it('pulls it back from the right and bottom edges', () => {
    expect(placePopup({ x: 790, y: 590 }, size, container)).toEqual({ x: 592, y: 292 })
  })

  it('keeps a margin from the left and top edges', () => {
    expect(placePopup({ x: -50, y: 2 }, size, container)).toEqual({ x: 8, y: 8 })
  })

  it('pins a popup taller than the container to the top instead of pushing it off-screen', () => {
    expect(placePopup({ x: 100, y: 200 }, { width: 200, height: 560 }, { width: 800, height: 320 })).toEqual({ x: 100, y: 8 })
  })

  it('pins a popup wider than the container to the left', () => {
    expect(placePopup({ x: 40, y: 40 }, { width: 400, height: 100 }, { width: 360, height: 600 })).toEqual({ x: 8, y: 40 })
  })
})

describe('scrollablePopupStyle', () => {
  it('caps the height at the room left below the popup, and scrolls the rest', () => {
    expect(scrollablePopupStyle(120)).toMatchObject({ maxHeight: 'calc(100% - 128px)', overflowY: 'auto' })
  })

  it('stops scrolling from carrying on into the page and allows finger scrolling', () => {
    expect(scrollablePopupStyle(0)).toMatchObject({ overscrollBehavior: 'contain', touchAction: 'pan-y' })
  })
})
