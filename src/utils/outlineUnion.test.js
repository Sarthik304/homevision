import { describe, expect, it } from 'vitest'
import { mergedOutlines } from './outlineUnion'

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
const area = (points) => Math.abs(points.reduce((sum, [x, y], i) => sum + (x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y), 0)) / 2
const signed = (points) => points.reduce((sum, [x, y], i) => sum + (x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y), 0) / 2
const totalArea = (loops) => loops.reduce((sum, loop) => sum + signed(loop.points), 0) // (a hole counts against it)

describe('mergedOutlines', () => {
  it('gives a single polygon back as it is', () => {
    const [loop, ...others] = mergedOutlines([box(0, 0, 4, 3)])
    expect(others).toEqual([])
    expect(loop.closed).toBe(true)
    expect(loop.points).toHaveLength(4)
    expect(area(loop.points)).toBeCloseTo(12)
  })

  it('joins two boxes that meet along a whole edge into one, with no line left between them', () => {
    const loops = mergedOutlines([box(0, 0, 2, 1), box(2, 0, 5, 1)])
    expect(loops).toHaveLength(1)
    expect(loops[0].points).toHaveLength(4) // the join and the straight runs are gone
    expect(area(loops[0].points)).toBeCloseTo(5)
  })

  it('joins boxes that meet along only part of an edge (a T)', () => {
    const loops = mergedOutlines([box(0, 0, 6, 1), box(2, 1, 3, 4)])
    expect(loops).toHaveLength(1)
    expect(loops[0].points).toHaveLength(8)
    expect(area(loops[0].points)).toBeCloseTo(6 + 3)
  })

  it('takes the union of boxes that overlap, leaving no stub of either inside the other', () => {
    const loops = mergedOutlines([box(0, 0, 4, 4), box(3, 1, 7, 2)])
    expect(loops).toHaveLength(1)
    expect(area(loops[0].points)).toBeCloseTo(16 + 3)
    expect(loops[0].points).toHaveLength(8)
  })

  it('drops a box that lies wholly inside another', () => {
    const loops = mergedOutlines([box(0, 0, 10, 10), box(2, 2, 3, 3)])
    expect(loops).toHaveLength(1)
    expect(area(loops[0].points)).toBeCloseTo(100)
  })

  it('draws a room’s four walls as two loops: the outside of the house and the face of the room', () => {
    // 5 x 4 room, walls 0.2 thick, the four boxes meeting at the corners
    const walls = [box(-0.1, -0.1, 5.1, 0.1), box(4.9, 0.1, 5.1, 3.9), box(-0.1, 3.9, 5.1, 4.1), box(-0.1, 0.1, 0.1, 3.9)]
    const loops = mergedOutlines(walls)
    expect(loops).toHaveLength(2)
    const sizes = loops.map((loop) => area(loop.points)).sort((a, b) => a - b)
    expect(sizes[0]).toBeCloseTo(4.8 * 3.8)
    expect(sizes[1]).toBeCloseTo(5.2 * 4.2)
    expect(loops.every((loop) => loop.points.length === 4)).toBe(true)
    // the hole runs the other way round from the outside
    const [outer, inner] = [...loops].sort((a, b) => area(b.points) - area(a.points))
    expect(Math.sign(signed(outer.points))).toBe(-Math.sign(signed(inner.points)))
  })

  it('keeps the gap a door makes: the walls either side of it do not join', () => {
    const loops = mergedOutlines([box(0, 0, 2, 0.2), box(3, 0, 5, 0.2)])
    expect(loops).toHaveLength(2)
    expect(loops.map((loop) => area(loop.points)).sort()[0]).toBeCloseTo(0.4)
  })

  it('works with boxes that are turned', () => {
    const turned = (cx, cy, w, h, degrees) => {
      const a = (degrees * Math.PI) / 180
      return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)])
    }
    // two halves of one slanted wall, cut across it
    const a = turned(0, 0, 4, 0.2, 30)
    const b = turned(0, 0, 4, 0.2, 30).map(([x, y]) => [x + 4 * Math.cos(Math.PI / 6), y + 4 * Math.sin(Math.PI / 6)])
    const loops = mergedOutlines([a, b])
    expect(loops).toHaveLength(1)
    expect(loops[0].points).toHaveLength(4)
    expect(area(loops[0].points)).toBeCloseTo(8 * 0.2, 3)
  })

  it('keeps the area right whichever way round the boxes are given, and however they are listed', () => {
    const boxes = [box(0, 0, 3, 1), box(3, 0, 4, 5), box(1, 4, 3, 5), box(0, 1, 1, 4)]
    const forward = totalArea(mergedOutlines(boxes))
    const backward = totalArea(mergedOutlines([...boxes].reverse().map((b) => [...b].reverse())))
    expect(Math.abs(forward)).toBeCloseTo(Math.abs(backward))
  })

  it('works far from the origin and with coordinates that are not round', () => {
    const loops = mergedOutlines([box(1234.5678, -987.6543, 1237.5678, -985.6543), box(1237.5678, -987.6543, 1240.1, -985.6543)])
    expect(loops).toHaveLength(1)
    expect(area(loops[0].points)).toBeCloseTo(3 * 2 + 2.5322 * 2, 4)
  })

  it('has nothing for nothing, and ignores shapes with no area or no real numbers', () => {
    expect(mergedOutlines([])).toEqual([])
    expect(mergedOutlines([[[0, 0], [1, 0]], [[0, 0], [1, 1], [2, 2]], [[NaN, 0], [1, 0], [1, 1]]])).toEqual([])
  })
})
