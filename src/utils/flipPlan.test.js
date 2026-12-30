import { describe, expect, it } from 'vitest'
import { planAngle } from './compass'
import { flipRooms } from './flipLayout'
import { flipNorth, flipPlot } from './flipPlan'
import { cleanPlot, plotGaps } from './plot'

const AXES = ['x', 'y']
const plot = { x: 2, y: 1, width: 6, height: 4 }

describe('flipPlot', () => {
  it('moves the plot to the other side of the line, left to right, and does not change its size', () => {
    expect(flipPlot(plot, 'x', 10)).toEqual({ x: 12, y: 1, width: 6, height: 4 }) // it ran from 2 to 8, 2 to 8 short of the line at 10: now 12 to 18
    expect(flipPlot(plot, 'x', 5)).toEqual({ x: 2, y: 1, width: 6, height: 4 }) // (a plot centred on the line stays where it is)
  })

  it('does the same top to bottom', () => {
    expect(flipPlot(plot, 'y', 0)).toEqual({ x: 2, y: -5, width: 6, height: 4 })
    expect(flipPlot(plot, 'y', 3)).toEqual({ x: 2, y: 1, width: 6, height: 4 })
  })

  it('stays no plot when there was none, and ignores anything that is not a plot', () => {
    expect(flipPlot(null, 'x', 3)).toBeNull()
    expect(flipPlot(undefined, 'y', 3)).toBeNull()
    expect(flipPlot({ x: 1, y: 1, width: 0, height: 4 }, 'x', 3)).toBeNull()
    expect(flipPlot('plot', 'x', 3)).toBeNull()
  })

  it('leaves a plot as it is for a way to flip it, or a line, that makes no sense', () => {
    expect(flipPlot(plot, 'z', 3)).toEqual(plot)
    expect(flipPlot(plot, 'x', Number.NaN)).toEqual(plot)
    expect(flipPlot(plot, 'x', undefined)).toEqual(plot)
  })

  it('gives back the plot it was when flipped twice about the same line', () => {
    AXES.forEach((axis) => {
      ;[plot, { x: -3.4, y: 7.125, width: 12.5, height: 30.01 }].forEach((p) => expect(flipPlot(flipPlot(p, axis, 4.5), axis, 4.5)).toEqual(p))
    })
  })

  it('is a plot like any other: to the millimetre, and kept as cleanPlot keeps it', () => {
    const result = flipPlot(plot, 'x', 3.3333333)
    expect(result).toEqual(cleanPlot(result))
    expect(result.x).toBe(-1.333)
  })

  it('keeps the house the same distance from each side of the plot, the near side now being the far one, when flipped about the same line as the rooms', () => {
    const rooms = [
      { id: 'a', x: 3, y: 2, width: 3, height: 2, rotation: 0, walls: {}, doors: [], windows: [], furniture: [] },
      { id: 'b', x: 6, y: 2, width: 1.5, height: 3, rotation: 0, walls: {}, doors: [], windows: [], furniture: [] },
    ]
    AXES.forEach((axis) => {
      const about = axis === 'x' ? (3 + 7.5) / 2 : (2 + 5) / 2 // the middle of the joint box
      const flipped = flipRooms(rooms, ['a', 'b'], axis, { about }).rooms
      const before = plotGaps(plot, rooms)
      const after = plotGaps(flipPlot(plot, axis, about), flipped)
      const swap = axis === 'x' ? { left: 'right', right: 'left', top: 'top', bottom: 'bottom' } : { left: 'left', right: 'right', top: 'bottom', bottom: 'top' }
      Object.keys(before).forEach((side) => expect(after[swap[side]]).toBeCloseTo(before[side], 9))
    })
  })
})

describe('flipNorth', () => {
  it('turns north the way a mirror turns it, left to right: up and down stay, right and left trade places', () => {
    const turns = [[0, 0], [45, 315], [90, 270], [135, 225], [180, 180], [225, 135], [270, 90], [315, 45], [40, 320]]
    turns.forEach(([north, flipped]) => expect(flipNorth(north, 'x')).toBe(flipped))
  })

  it('and top to bottom: right and left stay, up and down trade places', () => {
    const turns = [[0, 180], [45, 135], [90, 90], [135, 45], [180, 0], [225, 315], [270, 270], [315, 225], [40, 140]]
    turns.forEach(([north, flipped]) => expect(flipNorth(north, 'y')).toBe(flipped))
  })

  it('points the way the plan says a direction on it points once it is mirrored (the plan counts clockwise from the top)', () => {
    for (let north = 0; north < 360; north += 7) {
      const arrow = { dx: Math.sin((north * Math.PI) / 180), dy: -Math.cos((north * Math.PI) / 180) }
      expect(flipNorth(north, 'x')).toBe(Math.round(planAngle(-arrow.dx, arrow.dy)) % 360)
      expect(flipNorth(north, 'y')).toBe(Math.round(planAngle(arrow.dx, -arrow.dy)) % 360)
    }
  })

  it('is as it was after two flips the same way', () => {
    AXES.forEach((axis) => {
      for (let north = 0; north < 360; north += 1) expect(flipNorth(flipNorth(north, axis), axis)).toBe(north)
    })
  })

  it('stays "not set" when it was not, and ignores what is not a direction', () => {
    ;[null, undefined, Number.NaN, 'north', Infinity].forEach((value) => AXES.forEach((axis) => expect(flipNorth(value, axis)).toBeNull()))
  })

  it('keeps whole degrees from 0 to 359, as the plan keeps north, and leaves it alone for a way to flip it that makes no sense', () => {
    expect(flipNorth(40.4, 'x')).toBe(320)
    expect(flipNorth(-90, 'x')).toBe(90)
    expect(flipNorth(725, 'y')).toBe(175)
    expect(flipNorth(40, 'sideways')).toBe(40)
  })
})
