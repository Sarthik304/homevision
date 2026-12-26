import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import useColumnStore from './useColumnStore'
import { twoRoomState } from '../test/fixtureRooms'
import { MAX_COLUMNS, isBoundaryLoadBearing } from '../utils/structure'
import { sanitizeRooms } from '../utils/sanitizeRooms'
import { fromStoredPlan, toStoredPlan } from '../utils/storedPlan'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime())
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms) // opening a design starts with an empty history
  useColumnStore.setState({ selectedColumnId: null })
})

afterEach(() => vi.useRealTimers())

describe('marking a wall as load-bearing', () => {
  it('marks one wall of a room, and a wall the two rooms share in both, in one undo step', () => {
    store().setWallLoadBearing(1, 'top', true)
    expect(isBoundaryLoadBearing(getRoom(1), 'top')).toBe(true)
    expect(getRoom(2).loadBearing).toBeUndefined()
    vi.advanceTimersByTime(1000)
    store().setWallLoadBearing(1, 'right', true)
    expect(getRoom(2).loadBearing).toEqual({ left: true })
    store().undo()
    expect(getRoom(1).loadBearing).toEqual({ top: true })
    expect(getRoom(2).loadBearing).toBeUndefined()
  })

  it('takes the mark off, leaving no field behind', () => {
    store().setWallLoadBearing(1, 'top', true)
    store().setWallLoadBearing(1, 'top', false)
    expect('loadBearing' in getRoom(1)).toBe(false)
  })

  it('marks a wall drawn inside a room, and takes it off', () => {
    store().addInteriorWall(1)
    const id = getRoom(1).interiorWalls[0].id
    store().setInteriorLoadBearing(1, id, true)
    expect(getRoom(1).interiorWalls[0].loadBearing).toBe(true)
    store().setInteriorLoadBearing(1, id, false)
    expect('loadBearing' in getRoom(1).interiorWalls[0]).toBe(false)
  })

  it('takes the mark off a wall that is removed, and keeps the others', () => {
    store().setWallLoadBearing(1, 'top', true)
    store().setWallLoadBearing(1, 'left', true)
    store().toggleWall(1, 'top')
    expect(getRoom(1).loadBearing).toEqual({ left: true })
  })

  it('goes with a copy of the room, and is left off a new floor', () => {
    store().setWallLoadBearing(1, 'top', true)
    store().duplicateRoom(1)
    const copy = store().rooms.find((r) => r.name === 'Living Room copy')
    expect(copy.loadBearing).toEqual({ top: true })
    store().addLevel()
    const upstairs = store().rooms.filter((r) => r.level === 1)
    expect(upstairs.length).toBeGreaterThan(0)
    upstairs.forEach((r) => expect('loadBearing' in r).toBe(false))
  })

  it('goes with the plan: through a stored plan and back, and through the clean-up on load', () => {
    store().setWallLoadBearing(1, 'top', true)
    store().addColumn(1)
    const back = sanitizeRooms(fromStoredPlan(toStoredPlan(store().rooms)).rooms)
    expect(back[0].loadBearing).toEqual({ top: true })
    expect(back[0].columns).toHaveLength(1)
  })
})

describe('columns', () => {
  it('adds one at a free spot and gives back its id', () => {
    const id = store().addColumn(1)
    expect(id).toBeTruthy()
    expect(getRoom(1).columns).toEqual([{ id, x: 6, y: 5 }])
    expect(store().addColumn(99)).toBeNull()
  })

  it('adds a second one clear of the first', () => {
    store().addColumn(1)
    const second = store().addColumn(1)
    const [a, b] = getRoom(1).columns
    expect(b.id).toBe(second)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.3)
  })

  it('changes a size, makes a column round, and moves it, keeping it inside the room', () => {
    const id = store().addColumn(1)
    store().updateColumn(1, id, { size: 0.45, round: true })
    store().updateColumn(1, id, { x: 100, y: 3 })
    expect(getRoom(1).columns[0]).toEqual({ id, x: 11.775, y: 3, size: 0.45, round: true })
  })

  it('copies a column to a spot beside it, with an id of its own', () => {
    const id = store().addColumn(1)
    const copy = store().duplicateColumn(1, id)
    expect(copy).not.toBe(id)
    expect(getRoom(1).columns).toHaveLength(2)
    expect(store().duplicateColumn(1, 'nope')).toBeNull()
  })

  it('deletes a column, and the room has no columns field when none is left', () => {
    const id = store().addColumn(1)
    store().removeColumn(1, id)
    expect('columns' in getRoom(1)).toBe(false)
  })

  it('stops at the most a room can hold', () => {
    for (let i = 0; i < MAX_COLUMNS + 3; i++) store().addColumn(1)
    expect(getRoom(1).columns).toHaveLength(MAX_COLUMNS)
  })

  it('keeps columns inside a room that is made smaller, and gives a copy of a room columns with new ids', () => {
    const id = store().addColumn(1)
    store().updateColumn(1, id, { x: 11, y: 9 })
    store().updateRoom(1, { width: 5, height: 4 })
    expect(getRoom(1).columns[0]).toMatchObject({ x: 4.85, y: 3.85 })
    store().duplicateRoom(1)
    const copy = store().rooms.find((r) => r.name === 'Living Room copy')
    expect(copy.columns).toHaveLength(1)
    expect(copy.columns[0].id).not.toBe(id)
  })

  it('is left off a new floor, which starts empty', () => {
    store().addColumn(1)
    store().addLevel()
    store().rooms.filter((r) => r.level === 1).forEach((r) => expect('columns' in r).toBe(false))
  })

  it('is undone as one step', () => {
    store().addColumn(1)
    store().undo()
    expect('columns' in getRoom(1)).toBe(false)
  })
})

describe('which column is picked', () => {
  it('lets go of the column when anything else is picked, or another room', () => {
    const id = store().addColumn(1)
    store().selectRoom(1)
    useColumnStore.getState().selectColumn(id)
    expect(useColumnStore.getState().selectedColumnId).toBe(id)
    store().selectRoom(1) // (picking the same room again keeps it)
    expect(useColumnStore.getState().selectedColumnId).toBe(id)
    store().selectFurniture('x')
    expect(useColumnStore.getState().selectedColumnId).toBeNull()
    useColumnStore.getState().selectColumn(id)
    store().selectBoundaryWall('top')
    expect(useColumnStore.getState().selectedColumnId).toBeNull()
    useColumnStore.getState().selectColumn(id)
    store().selectRoom(2)
    expect(useColumnStore.getState().selectedColumnId).toBeNull()
    useColumnStore.getState().selectColumn(id)
    store().selectRoom(null)
    expect(useColumnStore.getState().selectedColumnId).toBeNull()
  })
})
