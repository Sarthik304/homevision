import { describe, expect, it } from 'vitest'
import { MAX_BEAMS } from './structure'
import { joinMessage, joinRooms, splitRoom } from './roomSplitMerge'

const ALL = { top: true, bottom: true, left: true, right: true }
const room = (id, name, x, y, width, height, extra = {}) => ({
  id, name, shape: 'rect', x, y, width, height, rotation: 0, walls: { ...ALL }, wallColor: '#ffffff', floorColor: '#d4c5a9', wallColors: {},
  doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})
const beam = (id, x1, y1, x2, y2, extra = {}) => ({ id, x1, y1, x2, y2, width: 0.23, depth: 0.3, ...extra })
let counter = 100
const newId = () => ++counter

describe('splitting a room that has beams', () => {
  const big = (beams) => room(1, 'Hall', 0, 0, 8, 4, { beams })

  it('gives a beam on one side of the new wall to the room it is in, measured from that room\'s own corner', () => {
    const { first, second } = splitRoom([big([beam('a', 0.5, 1, 3, 1), beam('b', 5, 3, 7.5, 3, { depth: 0.45 })])], 1, { axis: 'down', at: 4, newId })
    expect(first.beams).toEqual([beam('a', 0.5, 1, 3, 1)])
    expect(second.beams).toEqual([beam('b', 1, 3, 3.5, 3, { depth: 0.45 })])
  })

  it('cuts a beam that crosses the new wall in two, at the wall, a piece in each room with the same section', () => {
    const { first, second } = splitRoom([big([beam('a', 0, 2, 8, 2, { width: 0.3, depth: 0.45 })])], 1, { axis: 'down', at: 3, newId })
    expect(first.beams).toEqual([beam('a', 0, 2, 3, 2, { width: 0.3, depth: 0.45 })])
    expect(second.beams).toHaveLength(1)
    expect(second.beams[0]).toMatchObject({ x1: 0, y1: 2, x2: 5, y2: 2, width: 0.3, depth: 0.45 })
    expect(second.beams[0].id).not.toBe('a')
  })

  it('cuts a slanted beam where it meets the wall, and a beam drawn from right to left the same way', () => {
    const slanted = splitRoom([big([beam('a', 0, 0, 8, 4)])], 1, { axis: 'down', at: 4, newId })
    expect(slanted.first.beams[0]).toMatchObject({ x1: 0, y1: 0, x2: 4, y2: 2 })
    expect(slanted.second.beams[0]).toMatchObject({ x1: 0, y1: 2, x2: 4, y2: 4 })
    const backwards = splitRoom([big([beam('a', 8, 0, 0, 4)])], 1, { axis: 'down', at: 4, newId })
    // (each piece keeps the way the beam was drawn: from its right end to its left)
    expect(backwards.first.beams[0]).toMatchObject({ x1: 4, y1: 2, x2: 0, y2: 4 })
    expect(backwards.second.beams[0]).toMatchObject({ x1: 4, y1: 0, x2: 0, y2: 2 })
  })

  it('cuts across the room the other way too', () => {
    const { first, second } = splitRoom([room(1, 'Hall', 0, 0, 4, 8, { beams: [beam('a', 2, 0, 2, 8)] })], 1, { axis: 'across', at: 5, newId })
    expect(first.beams[0]).toMatchObject({ x1: 2, y1: 0, x2: 2, y2: 5 })
    expect(second.beams[0]).toMatchObject({ x1: 2, y1: 0, x2: 2, y2: 3 })
  })

  it('leaves out a piece too short to be a beam', () => {
    const { first, second } = splitRoom([big([beam('a', 0, 2, 4.1, 2)])], 1, { axis: 'down', at: 4, newId })
    expect(first.beams).toHaveLength(1)
    expect('beams' in second).toBe(false)
  })

  it('has no beams field on a room that has none, and does not repeat a beam in both', () => {
    const { first, second } = splitRoom([big([beam('a', 0.5, 1, 3, 1)])], 1, { axis: 'down', at: 4, newId })
    expect(first.beams).toHaveLength(1)
    expect('beams' in second).toBe(false)
    const none = splitRoom([room(1, 'Hall', 0, 0, 8, 4)], 1, { axis: 'down', at: 4, newId })
    expect('beams' in none.first).toBe(false)
    expect('beams' in none.second).toBe(false)
  })

  it('gives a beam that lies along the new wall to one room only', () => {
    const { first, second } = splitRoom([big([beam('a', 4, 0.5, 4, 3.5)])], 1, { axis: 'down', at: 4, newId })
    expect((first.beams ?? []).length + (second.beams ?? []).length).toBe(1)
  })
})

describe('joining rooms that have beams', () => {
  const left = room(1, 'Living', 0, 0, 5, 4, { beams: [beam('a', 0, 1, 5, 1)] })
  const right = room(2, 'Dining', 5, 0, 3, 4, { beams: [beam('b', 0, 3, 3, 3), beam('a', 1, 2, 2, 2)] })

  it('keeps every beam where it was on the plan, with an id of its own each', () => {
    const { room: joined } = joinRooms([left, right], 1, 2)
    expect(joined.beams.map((b) => [b.x1, b.y1, b.x2, b.y2])).toEqual([[0, 1, 5, 1], [5, 3, 8, 3], [6, 2, 7, 2]])
    expect(new Set(joined.beams.map((b) => b.id)).size).toBe(3)
  })

  it('keeps the section of each beam', () => {
    const { room: joined } = joinRooms([left, room(2, 'Dining', 5, 0, 3, 4, { beams: [beam('b', 0, 3, 3, 3, { depth: 0.45 })] })], 1, 2)
    expect(joined.beams.map((b) => b.depth)).toEqual([0.3, 0.45])
  })

  it('has no beams field when neither room had any', () => {
    expect('beams' in joinRooms([room(1, 'Living', 0, 0, 5, 4), room(2, 'Dining', 5, 0, 3, 4)], 1, 2).room).toBe(false)
  })

  it('shifts beams of a room that moves when the two are made one (the second room is below the first)', () => {
    const top = room(1, 'Hall', 0, 0, 4, 3, { beams: [beam('a', 0, 1, 4, 1)] })
    const bottom = room(2, 'Study', 0, 3, 4, 3, { beams: [beam('b', 0, 1, 4, 1)] })
    const { room: joined } = joinRooms([top, bottom], 1, 2)
    expect(joined.beams.map((b) => b.y1)).toEqual([1, 4])
  })

  it('holds no more than a room can, and says that some were left out', () => {
    const many = (id, x) => room(id, `R${id}`, x, 0, 4, 40, { beams: Array.from({ length: MAX_BEAMS }, (_, i) => beam(`${id}-${i}`, 0, i + 1, 4, i + 1)) })
    const result = joinRooms([many(1, 0), many(2, 4)], 1, 2)
    expect(result.room.beams).toHaveLength(MAX_BEAMS)
    expect(result.lostBeams).toBe(MAX_BEAMS)
    expect(joinMessage(result)).toContain(`no more than ${MAX_BEAMS} beams`)
    expect(joinRooms([left, right], 1, 2).lostBeams).toBe(0)
    expect(joinMessage(joinRooms([left, right], 1, 2))).not.toContain('beams were')
  })
})
