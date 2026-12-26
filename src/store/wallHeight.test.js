import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'
import { WALL_HEIGHT } from '../constants/levels'
import { boundaryHeight, interiorHeight } from '../utils/wallHeight'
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
})

afterEach(() => vi.useRealTimers())

describe('setWallHeight', () => {
  it('lowers one wall of a room and leaves the rest', () => {
    store().setWallHeight(1, 'top', 1.2)
    expect(boundaryHeight(getRoom(1), 'top')).toBe(1.2)
    expect(boundaryHeight(getRoom(1), 'bottom')).toBe(WALL_HEIGHT)
    expect(getRoom(2).wallHeights).toBeUndefined()
  })

  it('sets a wall the two rooms share in both, and one undo puts both back', () => {
    store().setWallHeight(1, 'right', 0.9)
    expect(boundaryHeight(getRoom(2), 'left')).toBe(0.9)
    store().undo()
    expect(getRoom(1).wallHeights).toBeUndefined()
    expect(getRoom(2).wallHeights).toBeUndefined()
  })

  it('goes back to the full height, and a copy of the room keeps the heights', () => {
    store().setWallHeight(1, 'top', 1.2)
    store().duplicateRoom(1)
    const copy = store().rooms.find((r) => r.name === 'Living Room copy')
    expect(boundaryHeight(copy, 'top')).toBe(1.2)
    store().setWallHeight(1, 'top', WALL_HEIGHT)
    expect('wallHeights' in getRoom(1)).toBe(false)
  })

  it('travels with the saved plan: it is stored with the room and loads back the same', () => {
    store().setWallHeight(1, 'top', 1.2)
    const stored = JSON.parse(JSON.stringify(toStoredPlan(store().rooms, null)))
    const loaded = fromStoredPlan(stored)
    expect(boundaryHeight(loaded.rooms.find((r) => r.id === 1), 'top')).toBe(1.2)
    expect(sanitizeRooms(store().rooms)).toEqual(store().rooms)
  })
})

describe('setInteriorWallHeight', () => {
  it('lowers a wall drawn inside a room, and full height removes the field', () => {
    store().addInteriorWall(1)
    const id = getRoom(1).interiorWalls[0].id
    store().setInteriorWallHeight(1, id, 1.1)
    expect(interiorHeight(getRoom(1).interiorWalls[0])).toBe(1.1)
    store().setInteriorWallHeight(1, id, WALL_HEIGHT)
    expect('height' in getRoom(1).interiorWalls[0]).toBe(false)
  })

  it('keeps the height when the wall is moved or changed another way', () => {
    store().addInteriorWall(1)
    const id = getRoom(1).interiorWalls[0].id
    store().setInteriorWallHeight(1, id, 1.1)
    store().updateInteriorWall(1, id, { thickness: 0.2 })
    expect(getRoom(1).interiorWalls[0]).toMatchObject({ height: 1.1, thickness: 0.2 })
  })
})
