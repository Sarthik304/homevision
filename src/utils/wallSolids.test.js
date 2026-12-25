import { describe, expect, it } from 'vitest'
import { buildSolidSegments } from './wallSolids'
import { WALL_HEIGHT } from '../constants/levels'

const door = { start: 1, end: 2, bottom: 0, top: 2.1, type: 'door' }
const window = { start: 3, end: 4, bottom: 0.9, top: 2.1, type: 'window' }
// the highest and lowest point of the solid pieces, and the area they cover
const reach = (segments) => ({ low: Math.min(...segments.map((s) => s.y)), high: Math.max(...segments.map((s) => s.y + s.h)) })
const area = (segments) => segments.reduce((sum, s) => sum + s.w * s.h, 0)

describe('buildSolidSegments', () => {
  it('stands a plain wall as one piece to the top', () => {
    expect(buildSolidSegments(5, [])).toEqual([{ x: 0, w: 5, y: 0, h: WALL_HEIGHT }])
  })

  it('leaves a gap for a door and a pane-high gap for a window, with wall above both (full walls)', () => {
    const segments = buildSolidSegments(5, [door, window])
    expect(area(segments)).toBeCloseTo(5 * WALL_HEIGHT - 1 * 2.1 - 1 * 1.2, 9)
    expect(reach(segments).high).toBeCloseTo(WALL_HEIGHT, 9)
    // above the door and above and below the window
    expect(segments.some((s) => s.x === 1 && s.y === 2.1 && s.h > 0)).toBe(true)
    expect(segments.some((s) => s.x === 3 && s.y === 0 && s.h === 0.9)).toBe(true)
  })

  it('ends a lowered wall at the cut', () => {
    const segments = buildSolidSegments(5, [], 1.2)
    expect(segments).toEqual([{ x: 0, w: 5, y: 0, h: 1.2 }])
  })

  it('leaves a doorway open all the way up when the wall is cut below the top of the door', () => {
    const segments = buildSolidSegments(5, [door], 1.2)
    expect(reach(segments).high).toBeCloseTo(1.2, 9)
    expect(area(segments)).toBeCloseTo(4 * 1.2, 9)
    expect(segments.filter((s) => s.x >= 1 && s.x < 2)).toEqual([])
  })

  it('keeps the wall solid up to the cut under a window that starts above it, and not above the cut anywhere', () => {
    const segments = buildSolidSegments(5, [window], 0.5)
    expect(reach(segments).high).toBeCloseTo(0.5, 9)
    expect(area(segments)).toBeCloseTo(5 * 0.5, 9)
  })

  it('shows the part of the wall under a window that is cut through, and nothing above it', () => {
    const segments = buildSolidSegments(5, [window], 1.5)
    expect(reach(segments).high).toBeCloseTo(1.5, 9)
    expect(area(segments)).toBeCloseTo(5 * 1.5 - 1 * (1.5 - 0.9), 9)
  })

  it('builds the same wall for a cut at the full height as for none', () => {
    expect(buildSolidSegments(5, [door, window], WALL_HEIGHT)).toEqual(buildSolidSegments(5, [door, window]))
  })
})
