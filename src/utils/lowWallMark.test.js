import { describe, expect, it } from 'vitest'
import { darkColors, lightColors } from '../theme'
import { LOW_LABEL_THICKNESS, LOW_LINE_WIDTH, LOW_MIN_LABEL_ROOM, lowHeightText, lowMarkColour, lowWallLayout, lowWallText } from './lowWallMark'
import { markColour } from './structure'

describe('what is written by a lowered wall', () => {
  it('says the height in the plan unit, short, with no trailing zeros', () => {
    expect(lowWallText(1.2, 'm')).toBe('Low 1.2 m')
    expect(lowWallText(0.9, 'm')).toBe('Low 0.9 m')
    expect(lowWallText(1.22, 'ft')).toBe('Low 4 ft') // (the half wall the buttons offer for a plan in feet)
    expect(lowWallText(0.91, 'ft')).toBe('Low 2.99 ft')
    expect(lowHeightText(0.9144, 'yd')).toBe('1 yd')
    expect(lowHeightText(1.2, 'in')).toBe('47.2 in')
  })

  it('is drawn in a colour of its own, light and dark, that is not the load-bearing orange', () => {
    expect(lowMarkColour(lightColors)).not.toBe(lowMarkColour(darkColors))
    ;[lightColors, darkColors].forEach((c) => expect(lowMarkColour(c)).not.toBe(markColour(c)))
  })
})

describe('where the mark goes', () => {
  // a wall running left to right along y = 100, its room below it (the way into the room, n, is down the page)
  const wall = { from: { x: 20, y: 100 }, u: [1, 0], n: [0, 1], shift: 0, width: 3 }

  it('puts a dotted line along each stretch of wall with no door, on the side away from the room', () => {
    const { lines } = lowWallLayout({ ...wall, stretches: [[0, 60], [90, 140]] })
    expect(lines).toHaveLength(2)
    expect(lines[0][0]).toBe(20)
    expect(lines[0][2]).toBe(80)
    expect(lines[1][0]).toBe(110)
    expect(lines[1][2]).toBe(160)
    lines.forEach((line) => {
      expect(line[1]).toBeLessThan(100 - wall.width / 2) // (above the wall's face: the room is below it)
      expect(line[3]).toBe(line[1])
    })
  })

  it('is clear of the wall, and of the load-bearing words, which are on the room side', () => {
    const { lines, label } = lowWallLayout({ ...wall, stretches: [[0, 120]] })
    expect(100 - lines[0][1]).toBeGreaterThan(wall.width / 2)
    // (the load-bearing words sit 9 pixels or more into the room, so on the other side of the wall)
    expect(label.y).toBeLessThan(100 - wall.width / 2 - LOW_LINE_WIDTH)
    expect(label.y + LOW_LABEL_THICKNESS / 2).toBeLessThan(lines[0][1] + 0.01) // (and the words sit beyond the dotted line, not on it)
  })

  it('writes the words by the longest stretch, in the middle of it, running along the wall and the right way up', () => {
    const { label } = lowWallLayout({ ...wall, stretches: [[0, 40], [60, 160]] })
    expect(label.x).toBe(20 + 110)
    expect(label.width).toBe(72)
    expect(label.rotation).toBe(0)
    const turned = lowWallLayout({ from: { x: 0, y: 0 }, u: [-1, 0], n: [0, -1], width: 3, stretches: [[0, 100]] })
    expect(turned.label.rotation).toBe(0) // (a wall drawn right to left is read left to right all the same)
    const down = lowWallLayout({ from: { x: 0, y: 0 }, u: [0, 1], n: [1, 0], width: 3, stretches: [[0, 100]] })
    expect(down.label.rotation).toBe(90)
  })

  it('writes no words on a wall with no stretch long enough, but still draws the line', () => {
    const { lines, label } = lowWallLayout({ ...wall, stretches: [[0, LOW_MIN_LABEL_ROOM - 1]] })
    expect(lines).toHaveLength(1)
    expect(label).toBeNull()
    expect(lowWallLayout({ ...wall, stretches: [[0, LOW_MIN_LABEL_ROOM]] }).label).not.toBeNull()
  })

  it('keeps the words inside the stretch', () => {
    const { label } = lowWallLayout({ ...wall, stretches: [[0, 50]] })
    expect(label.width).toBe(44)
  })

  it('follows a wall built at its real thickness, whose middle is off the outline by `shift`', () => {
    const plain = lowWallLayout({ ...wall, stretches: [[0, 100]] }).lines[0][1]
    const built = lowWallLayout({ ...wall, shift: 5, width: 9, stretches: [[0, 100]] }).lines[0][1]
    expect(built).toBeCloseTo(100 + 5 - 4.5 - 3.5, 9)
    expect(built).toBeGreaterThan(plain - 20)
  })

  it('draws a wall with no door as one line, and a wall with a door in two', () => {
    expect(lowWallLayout({ ...wall, stretches: [[0, 100]] }).lines).toHaveLength(1)
    expect(lowWallLayout({ ...wall, stretches: [[0, 40], [70, 100]] }).lines).toHaveLength(2)
  })
})
