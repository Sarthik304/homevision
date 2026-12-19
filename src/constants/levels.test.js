import { describe, expect, it } from 'vitest'
import { STOREY_HEIGHT, WALL_HEIGHT, SLAB_THICKNESS, levelCount, levelElevation, levelName, levelOf, roomsOnLevel, sameLevel } from './levels'

describe('levels', () => {
  it('puts a room with no level on the ground floor', () => {
    expect(levelOf({})).toBe(0)
    expect(levelOf({ level: 2 })).toBe(2)
  })

  it('stacks floors one wall height plus a slab apart', () => {
    expect(STOREY_HEIGHT).toBeCloseTo(WALL_HEIGHT + SLAB_THICKNESS, 9)
    expect(levelElevation(0)).toBe(0)
    expect(levelElevation(2)).toBeCloseTo(2 * STOREY_HEIGHT, 9)
  })

  it('names the floors', () => {
    expect(levelName(0)).toBe('Ground floor')
    expect(levelName(1)).toBe('Level 1')
  })

  it('counts the levels the rooms span, at least one', () => {
    expect(levelCount([])).toBe(1)
    expect(levelCount([{}, {}])).toBe(1)
    expect(levelCount([{}, { level: 1 }])).toBe(2)
    expect(levelCount([{ level: 3 }])).toBe(4) // a lone upper room still means four levels exist
  })

  it('picks out the rooms of one level, and compares levels', () => {
    const rooms = [{ id: 1 }, { id: 2, level: 1 }, { id: 3, level: 0 }]
    expect(roomsOnLevel(rooms, 0).map((r) => r.id)).toEqual([1, 3])
    expect(roomsOnLevel(rooms, 1).map((r) => r.id)).toEqual([2])
    expect(sameLevel(rooms[0], rooms[2])).toBe(true)
    expect(sameLevel(rooms[0], rooms[1])).toBe(false)
  })
})
