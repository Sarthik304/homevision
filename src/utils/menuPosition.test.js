import { describe, expect, it } from 'vitest'
import { placeMenu } from './menuPosition'

const window = { width: 1000, height: 700 }
const menu = { width: 200, height: 180 }

describe('where the right-click menu goes', () => {
  it('opens with its corner at the click', () => {
    expect(placeMenu({ x: 300, y: 200 }, menu, window)).toEqual({ x: 300, y: 200 })
  })

  it('opens leftwards from a click near the right edge, and upwards from one near the bottom', () => {
    expect(placeMenu({ x: 900, y: 200 }, menu, window)).toEqual({ x: 700, y: 200 })
    expect(placeMenu({ x: 300, y: 650 }, menu, window)).toEqual({ x: 300, y: 470 })
    expect(placeMenu({ x: 990, y: 690 }, menu, window)).toEqual({ x: 790, y: 510 })
  })

  it('stays inside the window whatever happens', () => {
    expect(placeMenu({ x: -50, y: -20 }, menu, window)).toEqual({ x: 8, y: 8 })
    expect(placeMenu({ x: 5000, y: 5000 }, menu, window)).toEqual({ x: 792, y: 512 })
  })

  it('sits at the top and the left when it is bigger than the window', () => {
    expect(placeMenu({ x: 50, y: 300 }, { width: 400, height: 900 }, { width: 300, height: 400 })).toEqual({ x: 8, y: 8 })
  })
})
