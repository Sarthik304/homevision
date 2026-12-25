import { describe, expect, it } from 'vitest'
import { FRAME_WIDTH, SKIRTING_HEIGHT, leftOver, wallTrimPieces } from './wallTrim'

const door = { start: 2, end: 2.9, bottom: 0, top: 2.1, type: 'door' }
const window = { start: 4, end: 5.2, bottom: 0.9, top: 2.1, type: 'window' }
const ofKind = (pieces, kind) => pieces.filter((p) => p.kind === kind)

describe('wallTrimPieces', () => {
  it('runs skirting the whole length of a plain wall', () => {
    const pieces = wallTrimPieces(6, [], [0, 6])
    expect(pieces).toEqual([expect.objectContaining({ kind: 'skirting', x: 0, w: 6, y: 0, h: SKIRTING_HEIGHT })])
  })

  it('stops the skirting at each door frame, leaving the doorway clear', () => {
    const skirting = ofKind(wallTrimPieces(6, [door], [0, 6]), 'skirting')
    expect(skirting).toHaveLength(2)
    expect(skirting[0].x + skirting[0].w).toBeCloseTo(door.start - FRAME_WIDTH, 6)
    expect(skirting[1].x).toBeCloseTo(door.end + FRAME_WIDTH, 6)
  })

  it('frames a door on three sides (jambs and head) and not across the floor', () => {
    const frames = ofKind(wallTrimPieces(6, [door], [0, 6]), 'frame')
    expect(frames).toHaveLength(3)
    expect(frames.filter((f) => f.y === 0)).toHaveLength(2) // the two jambs start at the floor
    expect(frames.find((f) => f.y === door.top)).toMatchObject({ x: door.start, w: door.end - door.start })
  })

  it('frames a window on four sides in all and gives it a sill that stands out further', () => {
    const pieces = wallTrimPieces(6, [window], [0, 6])
    expect(ofKind(pieces, 'frame')).toHaveLength(3)
    const [sill] = ofKind(pieces, 'sill')
    expect(sill.y + sill.h).toBeCloseTo(window.bottom, 6)
    expect(sill.proud).toBeGreaterThan(ofKind(pieces, 'frame')[0].proud)
    expect(sill.w).toBeGreaterThan(window.end - window.start)
  })

  it('does not run skirting across a window, since a window sits above it', () => {
    expect(ofKind(wallTrimPieces(6, [window], [0, 6]), 'skirting')).toHaveLength(1)
  })

  it('trims a window that comes down to the floor like a doorway: framed, no sill, no skirting across it', () => {
    const french = { start: 3, end: 4.5, bottom: 0, top: 2.1, type: 'window' }
    const pieces = wallTrimPieces(6, [french], [0, 6])
    expect(ofKind(pieces, 'sill')).toHaveLength(0)
    expect(ofKind(pieces, 'frame').filter((f) => f.y === 0)).toHaveLength(2)
    const skirting = ofKind(pieces, 'skirting')
    expect(skirting).toHaveLength(2)
    skirting.forEach((s) => expect(s.x + s.w <= french.start - FRAME_WIDTH + 1e-9 || s.x >= french.end + FRAME_WIDTH - 1e-9).toBe(true))
  })

  it('only trims the stretch that faces the room', () => {
    const [skirting] = ofKind(wallTrimPieces(6, [], [1, 4]), 'skirting')
    expect(skirting).toMatchObject({ x: 1, w: 3 })
  })

  it('ignores openings outside that stretch, and an empty stretch', () => {
    expect(ofKind(wallTrimPieces(6, [door], [3.5, 6]), 'frame')).toHaveLength(0)
    expect(wallTrimPieces(6, [], [3, 3])).toEqual([])
  })

  it('keeps a stretch that runs past the wall inside it', () => {
    const [skirting] = ofKind(wallTrimPieces(6, [], [-0.1, 6.1]), 'skirting')
    expect(skirting).toMatchObject({ x: 0, w: 6 })
  })
})

describe('leftOver', () => {
  it('is the part of a stretch that the gaps do not cover', () => {
    expect(leftOver(0, 10, [[2, 3], [6, 8]])).toEqual([[0, 2], [3, 6], [8, 10]])
  })

  it('is the whole stretch when there are no gaps, and nothing when a gap covers it', () => {
    expect(leftOver(1, 4, [])).toEqual([[1, 4]])
    expect(leftOver(1, 4, [[0, 5]])).toEqual([])
  })

  it('copes with gaps that overlap or hang over the ends', () => {
    expect(leftOver(0, 10, [[-1, 2], [1, 4], [9, 12]])).toEqual([[4, 9]])
  })
})
