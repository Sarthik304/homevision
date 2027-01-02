import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { FLOOR_STEP, MAX_STEPS, floorLifts, floorPieces, roomsOverlap } from './floorStack'

const room = (id, x, y, width, height, extra = {}) => ({ id, x, y, width, height, shape: 'rect', rotation: 0, ...extra })

describe('floorLifts', () => {
  it('leaves rooms that only touch, or stand apart, level', () => {
    const lifts = floorLifts([room(1, 0, 0, 4, 3), room(2, 4, 0, 3, 3), room(3, 10, 0, 2, 2)])
    expect([...lifts.values()]).toEqual([0, 0, 0])
  })

  it('leaves the sample house level: its rooms tile the plan exactly', () => {
    expect([...floorLifts(INITIAL_ROOMS).values()].every((lift) => lift === 0)).toBe(true)
  })

  it('stands the later room above the earlier one it overlaps', () => {
    const lifts = floorLifts([room(1, 0, 0, 6, 5), room(2, 3, 2, 4, 4)])
    expect(lifts.get(1)).toBe(0)
    expect(lifts.get(2)).toBeCloseTo(FLOOR_STEP, 9)
  })

  it('stands a strip of overlap, even a thin one, apart', () => {
    const lifts = floorLifts([room(1, 0, 0, 4, 3), room(2, 3.9, 0, 3, 3)]) // ten centimetres over
    expect(lifts.get(2)).toBeGreaterThan(0)
  })

  it('stacks a third room above both when it overlaps both, and does not stack ones that miss each other', () => {
    const lifts = floorLifts([room(1, 0, 0, 6, 6), room(2, 1, 1, 2, 2), room(3, 2, 2, 3, 3), room(4, 5.5, 5.5, 1, 1)])
    expect(lifts.get(2)).toBeCloseTo(FLOOR_STEP, 9)
    expect(lifts.get(3)).toBeCloseTo(2 * FLOOR_STEP, 9) // over the big room and over room 2
    expect(lifts.get(4)).toBeCloseTo(FLOOR_STEP, 9) // only over the big room
  })

  it('never compares rooms on different floors', () => {
    const lifts = floorLifts([room(1, 0, 0, 6, 5), room(2, 1, 1, 4, 3, { level: 1 })])
    expect(lifts.get(2)).toBe(0)
  })

  it('keeps a tall stack within a few centimetres', () => {
    const many = Array.from({ length: 30 }, (_, i) => room(i + 1, 0, 0, 5, 5))
    expect(Math.max(...floorLifts(many).values())).toBeCloseTo(MAX_STEPS * FLOOR_STEP, 9)
  })

  it('handles a turned room, an L-shaped room and its notch', () => {
    const turned = room(2, 2, 2, 4, 1, { rotation: 90 }) // stands up: 1 wide, 4 tall, about the same middle
    expect(roomsOverlap(room(1, 0, 0, 5, 5), turned)).toBe(true)
    const l = room(3, 0, 0, 6, 4, { shape: 'L', notchWidth: 3, notchHeight: 2 }) // notch in its top-right corner
    expect(roomsOverlap(l, room(4, 4, 0.5, 1.5, 1))).toBe(false) // sits in the notch
    expect(roomsOverlap(l, room(5, 1, 0.5, 1.5, 1))).toBe(true)
  })

  it('cuts a four-sided room into pieces that cover it', () => {
    const quad = room(1, 0, 0, 4, 4, { shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 4 }, bl: { x: 0, y: 4 } } })
    const total = floorPieces(quad).reduce((sum, piece) => sum + Math.abs(piece.reduce((s, p, i) => s + (p.x * piece[(i + 1) % piece.length].y - piece[(i + 1) % piece.length].x * p.y), 0) / 2), 0)
    expect(total).toBeCloseTo(16, 6)
  })
})
