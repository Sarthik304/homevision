import { describe, expect, it } from 'vitest'
import { summarizeDesign } from './designSummary'

const room = (id, fields = {}) => ({ id, name: `Room ${id}`, x: 0, y: 0, width: 4, height: 5, floorColor: '#aabbcc', wallColor: '#ffffff', ...fields })

describe('summarizeDesign', () => {
  it('reads a plain list of rooms: how many, how many floors, the areas and what to draw', () => {
    const summary = summarizeDesign([room(1), room(2, { x: 4 })])
    expect(summary.roomCount).toBe(2)
    expect(summary.floors).toBe(1)
    expect(summary.thumb).toHaveLength(2)
    expect(summary.carpet).toBeGreaterThan(0)
  })

  it('reads a plan saved with north in it, { rooms, north }, just the same', () => {
    const plain = summarizeDesign([room(1), room(2, { x: 4 })])
    const wrapped = summarizeDesign({ rooms: [room(1), room(2, { x: 4 })], north: 90 })
    expect(wrapped).toEqual(plain)
  })

  it('has less carpet than built-up area for a room with walls', () => {
    const { carpet, builtUp } = summarizeDesign([room(1)])
    expect(carpet).toBeLessThan(20) // the room is 4 x 5 m drawn, the walls take some of it
    expect(builtUp).toBeGreaterThan(carpet)
  })

  it('has equal carpet and built-up area for a room with every wall switched off', () => {
    const open = room(1, { walls: { top: false, right: false, bottom: false, left: false } })
    const { carpet, builtUp } = summarizeDesign([open])
    expect(carpet).toBeCloseTo(20)
    expect(builtUp).toBeCloseTo(20)
  })

  it('gives null for what cannot be read as a plan', () => {
    expect(summarizeDesign(null)).toBeNull()
    expect(summarizeDesign(undefined)).toBeNull()
    expect(summarizeDesign('garbage')).toBeNull()
    expect(summarizeDesign(42)).toBeNull()
    expect(summarizeDesign({ rooms: 'nope' })).toBeNull()
    expect(summarizeDesign({ north: 10 })).toBeNull()
  })

  it('reads an empty list of rooms: no rooms, one floor, nothing to draw, no area', () => {
    expect(summarizeDesign([])).toEqual({ roomCount: 0, floors: 1, carpet: 0, builtUp: 0, thumb: [] })
  })

  it('draws the ground floor of a house with several floors, and counts them', () => {
    const summary = summarizeDesign([room(1), room(2, { level: 1 }), room(3, { level: 1, x: 4 })])
    expect(summary.floors).toBe(2)
    expect(summary.roomCount).toBe(3)
    expect(summary.thumb.map((r) => r.id)).toEqual([1])
  })

  it('draws the lowest floor that has rooms when the ground floor has none', () => {
    const summary = summarizeDesign([room(1, { level: 1 }), room(2, { level: 2 })])
    expect(summary.thumb.map((r) => r.id)).toEqual([1])
    expect(summary.floors).toBe(3)
  })

  it('keeps only what a picture needs of each room', () => {
    const rich = room(1, {
      furniture: [{ id: 9, x: 1, y: 1, width: 1, depth: 1, height: 1 }],
      doors: [{ id: 5, wall: 'top', offset: 0.5, width: 0.9 }],
      pictures: [],
      rotation: 30,
    })
    const [thumb] = summarizeDesign([rich]).thumb
    expect(thumb).toEqual({ id: 1, x: 0, y: 0, width: 4, height: 5, rotation: 30, floorColor: '#aabbcc' })
    expect(thumb).not.toHaveProperty('furniture')
    expect(thumb).not.toHaveProperty('doors')
    expect(thumb).not.toHaveProperty('name')
  })

  it('keeps the shape of an L-shaped and a four-sided room', () => {
    const l = room(1, { shape: 'L', notchWidth: 2, notchHeight: 2 })
    const corners = { tl: { x: 0, y: 0 }, tr: { x: 4, y: 1 }, br: { x: 4, y: 5 }, bl: { x: 0, y: 5 } }
    const quad = room(2, { shape: 'quad', corners, x: 6 })
    const [thumbL, thumbQuad] = summarizeDesign([l, quad]).thumb
    expect(thumbL).toMatchObject({ shape: 'L', notchWidth: 2, notchHeight: 2 })
    expect(thumbQuad).toMatchObject({ shape: 'quad', corners })
  })

  it('cleans a damaged room the way opening it would, rather than failing', () => {
    const summary = summarizeDesign([{ id: 1, name: 'Hall', x: 'far', width: -5, height: NaN, floorColor: 'red' }])
    expect(summary).not.toBeNull()
    expect(summary.thumb[0].width).toBeGreaterThan(0)
    expect(summary.thumb[0].floorColor).toBe('#d4c5a9')
  })
})
