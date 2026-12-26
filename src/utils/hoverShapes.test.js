import { describe, expect, it } from 'vitest'
import { alongWall, bandPoints, boxPoints, openingUnder, withAlpha } from './hoverShapes'

describe('the hover highlight shapes', () => {
  it('a box has its four corners', () => {
    expect(boxPoints(10, 4)).toEqual([0, 0, 10, 0, 10, 4, 0, 4])
  })

  it('a band lies along a wall, half its width either side', () => {
    expect(bandPoints({ x: 0, y: 0 }, { x: 100, y: 0 }, 10, 40, 5)).toEqual([10, 5, 40, 5, 40, -5, 10, -5])
    const slanted = bandPoints({ x: 0, y: 0 }, { x: 0, y: 100 }, 0, 100, 3)
    expect(slanted.map((v) => Math.round(v))).toEqual([-3, 0, -3, 100, 3, 100, 3, 0])
  })

  it('a band along a wall of no length is nothing', () => {
    expect(bandPoints({ x: 1, y: 1 }, { x: 1, y: 1 }, 0, 0, 5)).toEqual([])
  })

  it('says how far along a wall a point is, whatever its side', () => {
    expect(alongWall({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 30, y: 9 })).toBe(30)
    expect(alongWall({ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 4, y: 20 })).toBe(20)
    expect(alongWall({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 4, y: 20 })).toBe(0)
  })

  it('finds the door or window under the pointer, with a pixel or two to spare', () => {
    const openings = [{ id: 'd', start: 20, end: 50 }, { id: 'w', start: 80, end: 120 }]
    expect(openingUnder(openings, 30)?.id).toBe('d')
    expect(openingUnder(openings, 51)?.id).toBe('d')
    expect(openingUnder(openings, 65)).toBeNull()
    expect(openingUnder(openings, 100)?.id).toBe('w')
    expect(openingUnder([], 5)).toBeNull()
  })

  it('gives a colour an opacity', () => {
    expect(withAlpha('#0058A3', 0.12)).toBe('rgba(0, 88, 163, 0.12)')
    expect(withAlpha('transparent', 0.5)).toBe('transparent')
  })
})
