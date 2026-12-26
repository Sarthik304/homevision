import { describe, expect, it } from 'vitest'
import { joinMessage, joinRooms, loadBearingLostInJoin, splitRoom } from './roomSplitMerge'

const ALL = { top: true, bottom: true, left: true, right: true }
const room = (id, name, x, y, width, height, extra = {}) => ({
  id, name, shape: 'rect', x, y, width, height, rotation: 0, walls: { ...ALL }, wallColor: '#ffffff', floorColor: '#d4c5a9', wallColors: {},
  doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})

describe('splitting a room that has columns and marked walls', () => {
  const big = room(1, 'Hall', 0, 0, 8, 4, {
    loadBearing: { top: true, bottom: true, left: true },
    columns: [{ id: 'a', x: 2, y: 2 }, { id: 'b', x: 6, y: 1, size: 0.45, round: true }],
    interiorWalls: [{ id: 'w', x1: 6, y1: 0.5, x2: 6, y2: 3.5, thickness: 0.115, loadBearing: true, doors: [], windows: [], pictures: [] }],
  })

  it('gives each column to the room it stands in, measured from that room\'s own corner', () => {
    const { first, second } = splitRoom([big], 1, { axis: 'down', at: 4, name: 'Right', newId: () => 2 })
    expect(first.columns).toEqual([{ id: 'a', x: 2, y: 2 }])
    expect(second.columns).toEqual([{ id: 'b', x: 2, y: 1, size: 0.45, round: true }])
  })

  it('leaves no columns field on a room that has none, and does not repeat a column in both', () => {
    const { first, second } = splitRoom([room(1, 'Hall', 0, 0, 8, 4, { columns: [{ id: 'a', x: 1, y: 1 }] })], 1, { axis: 'down', at: 4, newId: () => 2 })
    expect(first.columns).toHaveLength(1)
    expect('columns' in second).toBe(false)
  })

  it('keeps each marked wall with the room that still has it, and the new wall is not marked', () => {
    const { first, second } = splitRoom([big], 1, { axis: 'down', at: 4, newId: () => 2 })
    // (the first room is the left half: its right wall is the new one)
    expect(first.loadBearing).toEqual({ top: true, bottom: true, left: true })
    expect(second.loadBearing).toEqual({ top: true, bottom: true })
    expect(first.interiorWalls).toHaveLength(0)
    expect(second.interiorWalls[0].loadBearing).toBe(true)
  })

  it('has no field at all when a split leaves a room with no marked walls', () => {
    const { first, second } = splitRoom([room(1, 'Hall', 0, 0, 8, 4, { loadBearing: { right: true } })], 1, { axis: 'down', at: 4, newId: () => 2 })
    expect('loadBearing' in first).toBe(false)
    expect(second.loadBearing).toEqual({ right: true })
  })

  it('does not mark the wall a split builds, even when the wall it was cut from was marked', () => {
    const { first, second } = splitRoom([room(1, 'Hall', 0, 0, 8, 4, { loadBearing: { right: true, left: true } })], 1, { axis: 'down', at: 4, newId: () => 2 })
    expect(first.loadBearing).toEqual({ left: true }) // (its right wall is the new one)
    expect(second.loadBearing).toEqual({ right: true })
  })
})

describe('joining rooms that have columns and marked walls', () => {
  const left = room(1, 'Living', 0, 0, 5, 4, { columns: [{ id: 'a', x: 1, y: 1 }], loadBearing: { top: true } })
  const right = room(2, 'Dining', 5, 0, 3, 4, { columns: [{ id: 'b', x: 1, y: 3, round: true }, { id: 'a', x: 2, y: 2 }], loadBearing: { top: true, bottom: true } })

  it('keeps every column where it stood on the plan, with an id of its own each', () => {
    const { room: joined } = joinRooms([left, right], 1, 2)
    expect(joined.columns.map((c) => [c.x, c.y])).toEqual([[1, 1], [6, 3], [7, 2]])
    expect(new Set(joined.columns.map((c) => c.id)).size).toBe(3)
  })

  it('keeps a wall marked when any stretch of it was', () => {
    const { room: joined } = joinRooms([left, right], 1, 2)
    expect(joined.loadBearing).toEqual({ top: true, bottom: true })
  })

  it('has no columns or marks on a joined room that had none', () => {
    const { room: joined } = joinRooms([room(1, 'A', 0, 0, 5, 4), room(2, 'B', 5, 0, 3, 4)], 1, 2)
    expect('columns' in joined).toBe(false)
    expect('loadBearing' in joined).toBe(false)
  })

  it('says which marked wall is lost when the wall between the two rooms was marked', () => {
    const between = room(1, 'Living', 0, 0, 5, 4, { loadBearing: { right: true } })
    const result = joinRooms([between, room(2, 'Dining', 5, 0, 3, 4)], 1, 2)
    expect(result.lostLoadBearing).toEqual(['the right wall of "Living"'])
    expect(result.room.loadBearing).toBeUndefined()
    expect(joinMessage(result)).toContain('A wall marked load-bearing went with it (the right wall of "Living"): check with your architect.')
    expect(loadBearingLostInJoin(between, room(2, 'Dining', 5, 0, 3, 4))).toEqual(['the right wall of "Living"'])
  })

  it('says nothing when the marked wall stays on the outside of the joined room', () => {
    expect(joinRooms([left, right], 1, 2).lostLoadBearing).toEqual([])
    expect(loadBearingLostInJoin(left, right)).toEqual([])
    expect(joinMessage(joinRooms([left, right], 1, 2))).not.toContain('load-bearing')
  })

  it('says nothing for two rooms that cannot be joined', () => {
    expect(loadBearingLostInJoin(left, room(3, 'Far', 20, 20, 3, 3, { loadBearing: { left: true } }))).toEqual([])
  })
})
