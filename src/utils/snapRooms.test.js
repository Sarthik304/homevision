import { describe, expect, it } from 'vitest'
import { SCALE } from '../constants/floorPlan'
import { ALIGN_MAX, alignThreshold, boxLines, findGuides, nearbyBoxes, sameGuides, snapEdge, snapMove } from './snapRooms'

const box = (x, y, width, height) => ({ x, y, width, height })
const SIZE = { width: 4, height: 3 }
// whether a number is on a line of the grid
const onGrid = (value, step) => Math.abs(value / step - Math.round(value / step)) < 1e-3
// whether a room spanning [from, to] has its start or its end on the grid
const sideOnGrid = (from, to, step) => onGrid(from, step) || onGrid(to, step)

describe('alignThreshold', () => {
  it('is a few pixels on the screen, so zooming in makes it finer', () => {
    expect(alignThreshold(1)).toBeCloseTo(6 / SCALE, 9) // 0.3 m
    expect(alignThreshold(3)).toBeCloseTo(6 / (SCALE * 3), 9)
  })

  it('is capped on a zoomed-out plan', () => {
    expect(alignThreshold(0.25)).toBe(ALIGN_MAX)
  })
})

describe('snapMove — clicking onto other rooms', () => {
  const other = [box(10, 0, 5, 5)]

  it('still goes flush against a neighbour first, as before', () => {
    const snapped = snapMove(SIZE, { x: 6.2, y: 1 }, other, { step: 0.0762 })
    expect(snapped.x).toBe(6) // right edge on the neighbour's left edge
    expect(snapped.xSnapped).toBe(true)
  })

  it('lines the top edge up with a room beside it, and says so with a guide', () => {
    const snapped = snapMove(SIZE, { x: 5, y: 0.2 }, [box(12, 0, 4, 5)])
    expect(snapped.y).toBe(0)
    expect(snapped.ySnapped).toBe(true)
    expect(snapped.guides).toContainEqual({ axis: 'y', at: 0, from: 5, to: 16 })
  })

  it('lines the bottom edges and the middles up too', () => {
    const bottom = snapMove(SIZE, { x: 0, y: 2.1 }, [box(8, 0, 4, 5)]) // bottom 5.1 against 5
    expect(bottom.y).toBeCloseTo(2, 9)
    const middle = snapMove(SIZE, { x: 0, y: 0.9 }, [box(8, 0, 4, 5)]) // middle 2.4 against 2.5
    expect(middle.y).toBeCloseTo(1, 9)
    expect(middle.guides.some((g) => g.axis === 'y' && g.at === 2.5)).toBe(true)
  })

  it('takes the nearest line when there are several within reach', () => {
    const snapped = snapMove(SIZE, { x: 5, y: 0.3 }, [box(12, 0, 4, 5), box(12, 0.1, 4, 5)], { threshold: 0.4 })
    expect(snapped.y).toBeCloseTo(0.1, 9)
  })

  it('works from the size alone: a box with a place of its own is not read for it', () => {
    const snapped = snapMove(box(99, 99, 4, 3), { x: 5, y: 0.2 }, [box(12, 0, 4, 5)])
    expect(snapped.y).toBe(0)
  })

  it('leaves an axis alone when nothing is within the threshold and the grid is off', () => {
    const snapped = snapMove(SIZE, { x: 5, y: 1.234 }, [box(12, 0, 4, 5)], { threshold: 0.1 })
    expect(snapped.y).toBe(1.234)
    expect(snapped.ySnapped).toBe(false)
    expect(snapped.guides).toEqual([])
  })

  it('does not line up with rooms that are far away', () => {
    const snapped = snapMove(SIZE, { x: 0, y: 0.1 }, [box(40, 0, 4, 5)])
    expect(snapped.y).toBe(0.1)
    expect(snapped.ySnapped).toBe(false)
  })

  it('draws one guide for a line several rooms share, running along all of them', () => {
    const rooms = [box(10, 0, 4, 3), box(10, 8, 4, 3)]
    const snapped = snapMove(SIZE, { x: 5, y: 4 }, rooms, { threshold: 0.3 }) // right edge 9 against their left edge 10: 1 m off, no snap
    expect(snapped.xSnapped).toBe(false)
    const aligned = snapMove(SIZE, { x: 10.1, y: 4 }, rooms, { threshold: 0.3 }) // left edges 10.1 vs 10
    expect(aligned.x).toBe(10)
    const guide = aligned.guides.find((g) => g.axis === 'x' && g.at === 10)
    expect(guide).toEqual({ axis: 'x', at: 10, from: 0, to: 11 })
  })
})

describe('snapMove — the grid', () => {
  const step = 0.0762 // 3 in

  it('puts the room on the grid when the grid is on and no room is near', () => {
    const snapped = snapMove(SIZE, { x: 1.01, y: 2.02 }, [], { step })
    expect(snapped.xSnapped && snapped.ySnapped).toBe(true)
    expect(sideOnGrid(snapped.x, snapped.x + SIZE.width, step)).toBe(true)
    expect(sideOnGrid(snapped.y, snapped.y + SIZE.height, step)).toBe(true)
    expect(Math.abs(snapped.x - 1.01)).toBeLessThanOrEqual(step / 2 + 1e-9)
  })

  it('puts the far side on the grid when the room is not a whole number of steps wide', () => {
    const snapped = snapMove({ width: 4.0381, height: 3 }, { x: 1.04, y: 1 }, [], { step })
    expect(onGrid(snapped.x, step) || onGrid(snapped.x + 4.0381, step)).toBe(true)
  })

  it('does not snap at all with the grid off and no room near', () => {
    const snapped = snapMove(SIZE, { x: 1.01, y: 2.02 }, [])
    expect(snapped).toMatchObject({ x: 1.01, y: 2.02, xSnapped: false, ySnapped: false })
  })

  it('prefers the next room to the grid, axis by axis', () => {
    // x is off the grid but 0.05 from a neighbour's edge; y has nothing near it
    const snapped = snapMove(SIZE, { x: 10.05, y: 20.01 }, [box(10, 18, 3, 3)], { step })
    expect(snapped.x).toBe(10)
    expect(sideOnGrid(snapped.y, snapped.y + SIZE.height, step)).toBe(true)
  })

  it('gives clean numbers, with no floating-point tails', () => {
    const snapped = snapMove(SIZE, { x: 0.31, y: 0.17 }, [], { step: 0.0254 })
    expect(snapped.x).toBe(Math.round(snapped.x * 1e4) / 1e4)
    expect(snapped.y).toBe(Math.round(snapped.y * 1e4) / 1e4)
  })

  it('gives the same answer when what it gave is dropped on it again', () => {
    const first = snapMove(SIZE, { x: 3.333, y: 7.777 }, [box(12, 0, 4, 5)], { step })
    const second = snapMove(SIZE, { x: first.x, y: first.y }, [box(12, 0, 4, 5)], { step })
    expect(second.x).toBeCloseTo(first.x, 9)
    expect(second.y).toBeCloseTo(first.y, 9)
  })
})

describe('findGuides', () => {
  it('finds a line a room shares with another, running from one to the other', () => {
    const guides = findGuides(box(0, 0, 4, 3), [box(4, 10, 3, 3)]) // the first one's right edge is the second one's left edge
    expect(guides).toEqual([{ axis: 'x', at: 4, from: 0, to: 13 }])
  })

  it('finds nothing when nothing lines up', () => {
    expect(findGuides(box(0, 0, 4, 3), [box(5.5, 7.5, 3, 3)])).toEqual([])
  })

  it('counts a middle on a middle, but not a middle on an edge', () => {
    expect(findGuides(box(0, 0, 4, 4), [box(10, 1, 2, 2)])).toEqual([{ axis: 'y', at: 2, from: 0, to: 12 }]) // both middles at y = 2
    expect(findGuides(box(0, 0, 4, 4), [box(10, 2, 2, 2)]).some((g) => g.at === 2)).toBe(false) // (its edge at 4 is on the first one's edge, but the middle at 2 is on nothing)
  })

  it('only looks at the lines it is given', () => {
    const others = [box(10, 0, 4, 3)]
    expect(findGuides(box(0, 0, 4, 3), others, boxLines(box(0, 0, 4, 3)).filter((l) => l.axis === 'x')).every((g) => g.axis === 'x')).toBe(true)
    expect(findGuides(box(0, 0, 4, 3), others, [{ axis: 'y', at: 0, kind: 'edge' }])).toEqual([{ axis: 'y', at: 0, from: 0, to: 14 }])
  })
})

describe('snapEdge', () => {
  const room = box(0, 0, 5, 4)
  const others = [box(8, 0, 4, 4)]

  it('clicks an edge onto the edge of a room it is brought near', () => {
    expect(snapEdge('x', 7.8, room, others)).toEqual({ at: 8, snapped: true })
    expect(snapEdge('x', 12.1, room, others)).toEqual({ at: 12, snapped: true })
  })

  it('clicks onto the grid when no room is near, and leaves the edge alone with the grid off', () => {
    expect(snapEdge('x', 6.04, room, others, { step: 0.1 })).toEqual({ at: 6, snapped: true })
    expect(snapEdge('x', 6.04, room, others)).toEqual({ at: 6.04, snapped: false })
  })

  it('prefers the room to the grid', () => {
    expect(snapEdge('y', 4.2, room, [box(0, 4.25, 4, 2)], { step: 0.1 })).toEqual({ at: 4.25, snapped: true })
  })
})

describe('nearbyBoxes', () => {
  it('keeps the rooms within reach in both directions and drops the far ones', () => {
    const here = box(0, 0, 4, 3)
    const near = box(6, 1, 2, 2)
    const farAcross = box(30, 0, 2, 2)
    const farDown = box(1, 30, 2, 2)
    expect(nearbyBoxes(here, [near, farAcross, farDown])).toEqual([near])
  })
})

describe('sameGuides', () => {
  it('tells equal drawings from different ones', () => {
    const a = [{ axis: 'x', at: 1, from: 0, to: 2 }]
    expect(sameGuides(a, [{ axis: 'x', at: 1, from: 0, to: 2 }])).toBe(true)
    expect(sameGuides(a, [{ axis: 'x', at: 1, from: 0, to: 3 }])).toBe(false)
    expect(sameGuides(a, [])).toBe(false)
    expect(sameGuides([], [])).toBe(true)
    expect(sameGuides(null, [])).toBe(false)
  })
})
