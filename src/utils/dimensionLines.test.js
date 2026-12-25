import { describe, expect, it } from 'vitest'
import { houseExtent, roomExtent, wallLabels, wallLengthText, wallSegments } from './dimensionLines'

const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 6, height: 4, shape: 'rect', ...extra })

describe('wallSegments', () => {
  it('gives a rectangle its four walls, each pointing into the room', () => {
    const walls = wallSegments(room())
    expect(walls.map((w) => w.length).sort()).toEqual([4, 4, 6, 6])
    const top = walls.find((w) => w.middle.y === 0)
    expect(top.middle.x).toBe(3)
    expect(top.inward.x).toBeCloseTo(0, 6)
    expect(top.inward.y).toBeCloseTo(1, 6) // down, into the room
    const right = walls.find((w) => w.middle.x === 6)
    expect(right.inward.x).toBeCloseTo(-1, 6) // left, into the room
  })

  it('gives an L its six walls, with the notch walls pointing into the L and not into the notch', () => {
    const l = room({ shape: 'L', width: 10, height: 8, notchWidth: 4, notchHeight: 3 })
    const walls = wallSegments(l)
    expect(walls).toHaveLength(6)
    const notchVertical = walls.find((w) => w.middle.x === 6 && w.length === 3) // x = 6, from y 0 to 3: the notch's side
    expect(notchVertical.inward.x).toBeCloseTo(-1, 6) // into the L (to the left), away from the notch
    const notchHorizontal = walls.find((w) => w.middle.y === 3 && w.length === 4)
    expect(notchHorizontal.inward.y).toBeCloseTo(1, 6) // down, into the L
  })

  it('walks a four-sided room by its own corners', () => {
    const quad = room({ shape: 'quad', width: 4, height: 4, corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 2 }, bl: { x: 0, y: 4 } } })
    const lengths = wallSegments(quad).map((w) => w.length)
    expect(lengths.map((n) => Math.round(n * 100) / 100).sort()).toEqual([2, 4, 4, 4.47])
  })

  it('carries the walls round with a room turned a quarter-turn', () => {
    // 6 x 4 turned 90° about its middle (3, 2): the 6 m walls now run up and down, 2 m either side of that middle
    const turned = wallSegments(room({ rotation: 90 }))
    const longWalls = turned.filter((w) => Math.abs(w.length - 6) < 1e-6)
    expect(longWalls.map((w) => Math.round(w.middle.x * 100) / 100).sort((a, b) => a - b)).toEqual([1, 5])
    // and each still points into the room, towards x = 3
    longWalls.forEach((w) => expect(Math.sign(w.inward.x)).toBe(Math.sign(3 - w.middle.x)))
  })
})

describe('extents', () => {
  it('measures a turned room by where it really reaches', () => {
    const e = roomExtent(room({ rotation: 90 })) // 6 x 4 turned: 4 wide, 6 tall, about the same middle (3, 2)
    expect(e.left).toBeCloseTo(1, 6)
    expect(e.right).toBeCloseTo(5, 6)
    expect(e.top).toBeCloseTo(-1, 6)
    expect(e.bottom).toBeCloseTo(5, 6)
  })

  it('is the box round every room', () => {
    expect(houseExtent([room(), room({ id: 2, x: 6, y: 2, width: 3, height: 5 })])).toEqual({ left: 0, right: 9, top: 0, bottom: 7 })
  })

  it('is nothing for no rooms', () => {
    expect(houseExtent([])).toBeNull()
  })
})

describe('wallLengthText', () => {
  it('is short, to a tenth, in the display unit', () => {
    expect(wallLengthText(3.8, 'm')).toBe('3.8 m')
    expect(wallLengthText(3.048, 'ft')).toBe('10 ft')
    expect(wallLengthText(3.0, 'm')).toBe('3 m')
  })
})

describe('wallLabels', () => {
  const walls = wallSegments(room())

  it('writes every wall of a room that is big enough on screen, each well inside the room', () => {
    const labels = wallLabels(walls, 'm', 2) // 6 x 4 m at 2x: 240 x 160 px
    expect(labels).toHaveLength(4)
    expect(labels.map((l) => l.text).sort()).toEqual(['4 m', '4 m', '6 m', '6 m'])
    labels.forEach((l) => {
      expect(l.x).toBeGreaterThan(0)
      expect(l.x).toBeLessThan(6)
      expect(l.y).toBeGreaterThan(0)
      expect(l.y).toBeLessThan(4)
    })
  })

  it('keeps a label clear of the resize handle on its wall, which grows as the plan is zoomed in', () => {
    const gapFromWall = (zoom) => {
      const left = wallLabels(walls, 'm', zoom).find((l) => l.text === '4 m' && l.x < 3) // the label of the wall at x = 0
      return left.x * 20 * zoom - (left.width / 2) // pixels from that wall to the label's near edge
    }
    expect(gapFromWall(2)).toBeGreaterThanOrEqual(5.5 * 2) // clear of a handle that reaches 5.5 plan pixels in, drawn at 2x
    expect(gapFromWall(4)).toBeGreaterThanOrEqual(5.5 * 4)
    expect(gapFromWall(4)).toBeGreaterThan(gapFromWall(2))
  })

  it('leaves out a wall too short on screen for its own length', () => {
    // at 0.3x the room is 36 x 24 px: even the 6 m wall is shorter than its label needs
    expect(wallLabels(walls, 'm', 0.3)).toHaveLength(0)
    // at 0.5x it is 60 x 40 px: the 6 m walls just fit, the 4 m walls (40 px) do not
    expect(wallLabels(walls, 'm', 0.5).every((l) => l.text === '6 m')).toBe(true)
  })

  it('leaves out a label that would land on another, keeping the longer wall\'s', () => {
    // a small room: its labels from opposite walls would meet in the middle
    const small = wallSegments(room({ width: 2, height: 1.2 }))
    const labels = wallLabels(small, 'm', 3.5) // 140 x 84 px: labels 24 px in from walls 84 px apart fit, those 24 px from 140 px walls do too
    const centres = labels.map((l) => [l.x, l.y])
    for (let i = 0; i < centres.length; i++) {
      for (let j = i + 1; j < centres.length; j++) {
        const dx = Math.abs(centres[i][0] - centres[j][0]) * 20 * 3.5
        const dy = Math.abs(centres[i][1] - centres[j][1]) * 20 * 3.5
        expect(dx >= 30 || dy >= 16).toBe(true) // never one on top of another
      }
    }
  })

  it('keeps clear of the boxes it is told to avoid, such as the room\'s own name', () => {
    const middle = { x: 3, y: 2, width: 120, height: 40 } // the name and size in the middle, at 2x: 120 x 40 px
    const labels = wallLabels(walls, 'm', 2, [middle])
    // the 4 m side walls' labels are 24 px in from x=0 and x=6 m (48 px in from... at 2x, 6 m = 240 px, so they sit at x=24 and 216)
    // and the name spans 60..180: clear. Nothing is dropped.
    expect(labels).toHaveLength(4)
    const tight = wallLabels(walls, 'm', 2, [{ x: 3, y: 2, width: 300, height: 40 }]) // a name as wide as the room: the side walls' labels are under it
    expect(tight.length).toBeLessThan(4)
  })
})
