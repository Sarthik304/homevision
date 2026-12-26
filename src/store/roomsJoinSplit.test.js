import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

let now
const later = (ms = 1000) => vi.setSystemTime((now += ms))

beforeEach(() => {
  vi.useFakeTimers()
  now = new Date('2026-01-01T00:00:00Z').getTime()
  vi.setSystemTime(now)
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms) // opening a design starts with an empty history
})

afterEach(() => vi.useRealTimers())

describe('joinRooms', () => {
  it('replaces the two rooms with one, selected, and says what it did', () => {
    const result = store().joinRooms(1, 2, 'Open living')
    expect(result.ok).toBe(true)
    expect(result.message).toBe('Joined "Living Room" and "Bedroom" into one room.')
    expect(store().rooms).toHaveLength(1)
    expect(getRoom(1)).toMatchObject({ name: 'Open living', width: 22, height: 10 })
    expect(store().selectedRoomId).toBe(1)
    expect(store().selectedRoomIds).toEqual([1])
    expect(store().revealRoomId).toBe(1) // (the plan flashes it, so it is plain which room it is)
  })

  it('is one undo step that gives both rooms back exactly, and redo does it again', () => {
    const before = store().rooms
    store().joinRooms(1, 2)
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
    expect(store().redo()).toBe(true)
    expect(store().rooms).toHaveLength(1)
  })

  it('is its own step even when it comes straight after another edit, and so is the edit after it', () => {
    store().updateRoom(1, { name: 'Lounge' })
    store().joinRooms(1, 2)
    store().updateRoom(1, { name: 'Great room' }) // (a moment later: not folded into the join)
    expect(store().undo()).toBe(true)
    expect(getRoom(1).name).not.toBe('Great room')
    expect(store().rooms).toHaveLength(1)
    expect(store().undo()).toBe(true)
    expect(store().rooms).toHaveLength(2)
    expect(getRoom(1).name).toBe('Lounge')
    expect(store().undo()).toBe(true)
    expect(getRoom(1).name).toBe('Living Room')
  })

  it('refuses a locked room and changes nothing, not even the undo list', () => {
    store().setRoomLocked(2, true)
    later()
    store().loadRooms(store().rooms)
    const before = store().rooms
    const result = store().joinRooms(1, 2)
    expect(result.ok).toBe(false)
    expect(result.reason).toMatch(/"Bedroom" is locked/)
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
  })

  it('refuses rooms that only touch at a corner', () => {
    store().updateRoom(2, { y: 10 })
    const result = store().joinRooms(1, 2)
    expect(result.ok).toBe(false)
    expect(result.reason).toMatch(/only touch at a corner/)
    expect(store().rooms).toHaveLength(2)
  })

  it('clears what was selected inside the rooms, and brings the joined room\'s floor up', () => {
    store().selectRoom(2)
    store().selectFurniture('whatever')
    store().joinRooms(1, 2)
    expect(store().selectedFurnitureId).toBeNull()
    expect(store().selectedRoomId).toBe(1)
  })
})

describe('splitRoom', () => {
  it('replaces the room with two, selects the first, and says what it did', () => {
    const result = store().splitRoom(1, { axis: 'down', at: 4 })
    expect(result.ok).toBe(true)
    expect(result.message).toBe('Split "Living Room" into "Living Room" and "Living Room (2)".')
    expect(store().rooms).toHaveLength(3)
    expect(getRoom(1)).toMatchObject({ x: 0, width: 4 })
    expect(store().rooms[1]).toMatchObject({ name: 'Living Room (2)', x: 4, width: 8 })
    expect(store().selectedRoomId).toBe(1)
  })

  it('is one undo step that gives the room back exactly', () => {
    const before = store().rooms
    store().splitRoom(1, { axis: 'across', at: 5, name: 'Study' })
    expect(store().rooms.map((r) => r.name)).toEqual(['Living Room', 'Study', 'Bedroom'])
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
  })

  it('refuses a locked room, and a wall that would cut through a door, changing nothing', () => {
    store().addDoor(1, 'left', 'bedroom')
    later()
    const before = store().rooms
    const through = store().splitRoom(1, { axis: 'across', at: 5 }) // (the door is in the middle of the left wall)
    expect(through.ok).toBe(false)
    expect(through.reason).toMatch(/doorway on the left wall would be cut in two/)
    store().setRoomLocked(1, true)
    later()
    const locked = store().splitRoom(1, { axis: 'down', at: 4 })
    expect(locked.ok).toBe(false)
    expect(locked.reason).toMatch(/locked/)
    expect(store().rooms).toHaveLength(2)
    expect(before).toHaveLength(2)
  })

  it('keeps a doorway shared with the next room working: it stays in both, in the right place', () => {
    store().addDoor(1, 'right', 'bedroom') // a doorway through the wall the two rooms share
    later()
    const id = getRoom(1).doors[0].id
    expect(getRoom(2).doors[0].id).toBe(id)
    store().splitRoom(1, { axis: 'across', at: 2 })
    // (a doorway in the middle of a 10 m wall is 5 m down: in the bottom half of the split room)
    const holders = store().rooms.filter((r) => r.doors.some((d) => d.id === id)).map((r) => r.name)
    expect(holders).toEqual(['Living Room (2)', 'Bedroom'])
  })
})
