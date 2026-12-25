import { describe, expect, it } from 'vitest'
import { labelBox, roomLabel } from './roomLabels'

const room = (extra) => ({ id: 1, name: 'Bedroom', x: 0, y: 0, width: 4, height: 3, shape: 'rect', ...extra })

describe('labelBox', () => {
  it('is the whole room for a rectangle', () => {
    expect(labelBox(room())).toEqual({ x: 0, y: 0, width: 4, height: 3 })
  })

  it('is the larger arm of an L, never the notch', () => {
    // 10 wide, 8 tall, notch 4 x 3 at the top right: the left arm is 6 x 8 = 48, the bottom arm 10 x 5 = 50
    expect(labelBox(room({ shape: 'L', width: 10, height: 8, notchWidth: 4, notchHeight: 3 }))).toEqual({ x: 0, y: 3, width: 10, height: 5 })
    // a deep, narrow notch leaves the left arm the larger
    expect(labelBox(room({ shape: 'L', width: 10, height: 8, notchWidth: 3, notchHeight: 6 }))).toEqual({ x: 0, y: 0, width: 7, height: 8 })
  })

  it('is centred on the middle of a four-sided room', () => {
    const quad = room({ shape: 'quad', width: 4, height: 4, corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 4 }, bl: { x: 0, y: 4 } } })
    const box = labelBox(quad)
    expect(box.x + box.width / 2).toBeCloseTo(2, 6)
    expect(box.y + box.height / 2).toBeCloseTo(2, 6)
    expect(box.width).toBeCloseTo(2.8, 6)
  })

  it('does not fail on a flat four-sided room', () => {
    const flat = room({ shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 0 }, bl: { x: 0, y: 0 } } })
    expect(() => labelBox(flat)).not.toThrow()
  })
})

describe('roomLabel', () => {
  it('writes the name and the size in the display unit, at the middle of the room', () => {
    const label = roomLabel(room({ x: 2, y: 1, width: 6, height: 4 }), 'm', 1)
    expect(label.lines).toEqual(['Bedroom', '6 × 4 m'])
    expect(label.x).toBeCloseTo(5, 6)
    expect(label.y).toBeCloseTo(3, 6)
  })

  it('follows the unit', () => {
    expect(roomLabel(room({ width: 3.048, height: 3.048 }), 'ft', 2).lines[1]).toBe('10 × 10 ft')
    expect(roomLabel(room({ width: 3.75, height: 3 }), 'm', 2).lines[1]).toBe('3.8 × 3 m') // to a tenth, without a trailing zero
  })

  it('writes nothing once the plan is zoomed out too far to read it', () => {
    expect(roomLabel(room(), 'm', 0.25)).toBeNull()
  })

  it('drops the size before the name when the room is narrow', () => {
    // 3.5 m across at 1:1 is 70 px: room for "Bedroom" (7 characters) but not for "3.5 × 2 m" (9)
    expect(roomLabel(room({ width: 3.5, height: 2 }), 'm', 1).lines).toEqual(['Bedroom'])
  })

  it('cuts a long name short with an ellipsis rather than writing past the walls', () => {
    const label = roomLabel(room({ name: 'Master bedroom with balcony', width: 4, height: 1.5 }), 'm', 1)
    expect(label.lines).toHaveLength(1)
    expect(label.lines[0].endsWith('…')).toBe(true)
    expect(label.lines[0].length).toBeLessThan('Master bedroom with balcony'.length)
  })

  it('keeps the name when there is only height for one line', () => {
    expect(roomLabel(room({ width: 8, height: 1.2 }), 'm', 1).lines).toEqual(['Bedroom'])
  })

  it('writes just the size for a room without a name', () => {
    expect(roomLabel(room({ name: '  ' }), 'm', 1).lines).toEqual(['4 × 3 m'])
  })

  it('sits in the arm of an L, not the notch', () => {
    const l = room({ shape: 'L', x: 0, y: 0, width: 10, height: 8, notchWidth: 6, notchHeight: 5 })
    const label = roomLabel(l, 'm', 1)
    // the left arm is 4 x 8 and the bottom arm 10 x 3: the left arm is larger, so the label is at its middle
    expect(label.x).toBeCloseTo(2, 6)
    expect(label.y).toBeCloseTo(4, 6)
  })

  it('swaps the sides of a room turned a quarter-turn', () => {
    // 8 x 3.5 turned on its side leaves 3.5 m across: room for "Bedroom" but not the size
    expect(roomLabel(room({ width: 8, height: 3.5, rotation: 90 }), 'm', 1).lines).toEqual(['Bedroom'])
    // 8 x 2 turned leaves only 2 m across, too little for either
    expect(roomLabel(room({ width: 8, height: 2, rotation: 90 }), 'm', 1)).toBeNull()
  })

  it('is cautious about a room turned at some other angle', () => {
    expect(roomLabel(room({ width: 8, height: 4, rotation: 45 }), 'm', 1)).toBeNull() // only a 2.8 m square is left
    expect(roomLabel(room({ width: 8, height: 4, rotation: 45 }), 'm', 3).lines).toEqual(['Bedroom', '8 × 4 m'])
  })

  it('carries the label with the room as it turns', () => {
    const l = room({ shape: 'L', width: 10, height: 8, notchWidth: 4, notchHeight: 3 }) // label in the bottom arm, at (5, 5.5)
    const upright = roomLabel(l, 'm', 3)
    expect(upright.x).toBeCloseTo(5, 6)
    expect(upright.y).toBeCloseTo(5.5, 6)
    const turned = roomLabel({ ...l, rotation: 90 }, 'm', 3) // 1.5 m below the room's middle (5, 4) becomes 1.5 m to its left
    expect(turned.x).toBeCloseTo(3.5, 6)
    expect(turned.y).toBeCloseTo(4, 6)
  })
})
