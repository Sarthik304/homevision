import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'
import { outerThickness, planThickness, sharedThickness } from '../utils/wallThickness'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

// edits made within half a second of each other are one undo step, so tests move the clock between them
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

describe('setWallThickness', () => {
  it('sets every outside wall, and every inner wall, in metres', () => {
    expect(planThickness(store().rooms)).toEqual({ outer: 0.23, inner: 0.23 })
    store().setWallThickness({ outer: 0.3 })
    expect(planThickness(store().rooms)).toEqual({ outer: 0.3, inner: 0.23 })
    later()
    store().setWallThickness({ inner: 0.115 })
    expect(planThickness(store().rooms)).toEqual({ outer: 0.3, inner: 0.115 })
  })

  it('sets the partitions drawn inside a room with the inner walls', () => {
    store().addInteriorWall(1)
    later()
    store().setWallThickness({ inner: 0.2 })
    expect(getRoom(1).interiorWalls[0].thickness).toBe(0.2)
    expect(planThickness(store().rooms).inner).toBe(0.2)
  })

  it('is one step in undo, and undo puts the walls back as they were', () => {
    store().setWallThickness({ outer: 0.3, inner: 0.15 })
    expect(store().canUndo).toBe(true)
    store().undo()
    expect(planThickness(store().rooms)).toEqual({ outer: 0.23, inner: 0.23 })
    store().redo()
    expect(planThickness(store().rooms)).toEqual({ outer: 0.3, inner: 0.15 })
  })

  it('is no step at all when the walls are that thick already', () => {
    store().setWallThickness({ outer: 0.23, inner: 0.23 })
    expect(store().canUndo).toBe(false)
    store().setWallThickness({ outer: 0.3 })
    later()
    const before = store().rooms
    store().setWallThickness({ outer: 0.3 })
    expect(store().rooms).toBe(before)
  })

  it('keeps a locked room where it is (thick walls are built around its outline, not into the plan)', () => {
    store().setRoomLocked(1, true)
    const { x, y, width, height } = getRoom(1)
    store().setWallThickness({ outer: 0.5, inner: 0.5 })
    expect(getRoom(1)).toMatchObject({ x, y, width, height, locked: true, wallThickness: 0.5 })
  })

  it('keeps the walls to what can be built', () => {
    store().setWallThickness({ outer: 4 })
    expect(planThickness(store().rooms).outer).toBe(0.6)
  })
})

describe('setRoomWallThickness', () => {
  it('sets all of one room`s walls, and nobody else`s', () => {
    store().setRoomWallThickness(1, 0.3)
    expect(outerThickness(getRoom(1))).toBe(0.3)
    expect(sharedThickness(getRoom(1))).toBe(0.3)
    expect(outerThickness(getRoom(2))).toBe(0.23)
  })

  it('is no undo step when nothing changes', () => {
    store().setRoomWallThickness(1, 0.23)
    expect(store().canUndo).toBe(false)
  })
})

describe('a new room or partition', () => {
  it('has the usual walls in a plan nobody set', () => {
    store().addRoom()
    const added = store().rooms[store().rooms.length - 1]
    expect(added).not.toHaveProperty('wallThickness')
    expect(added).not.toHaveProperty('innerWallThickness')
    later()
    store().addInteriorWall(1)
    expect(getRoom(1).interiorWalls[0].thickness).toBe(0.115)
  })

  it('has the walls the rest of the plan was set to', () => {
    store().setWallThickness({ outer: 0.3, inner: 0.15 })
    later()
    store().addRoom()
    const added = store().rooms[store().rooms.length - 1]
    expect(added).toMatchObject({ wallThickness: 0.3, innerWallThickness: 0.15 })
    later()
    store().addInteriorWall(1)
    expect(getRoom(1).interiorWalls[0].thickness).toBe(0.15)
  })
})
