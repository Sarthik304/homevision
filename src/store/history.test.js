import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'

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

describe('undo / redo', () => {
  it('does nothing when there is nothing to undo or redo', () => {
    expect(store().undo()).toBe(false)
    expect(store().redo()).toBe(false)
  })

  it('undoes the last change and redoes it again', () => {
    store().updateRoom(1, { name: 'Lounge' })
    later()
    store().updateRoom(1, { name: 'Den' })

    expect(store().undo()).toBe(true)
    expect(getRoom(1).name).toBe('Lounge')
    store().undo()
    expect(getRoom(1).name).toBe('Living Room')
    expect(store().undo()).toBe(false)

    store().redo()
    expect(getRoom(1).name).toBe('Lounge')
    store().redo()
    expect(getRoom(1).name).toBe('Den')
    expect(store().redo()).toBe(false)
  })

  it('treats a quick burst of changes, like dragging a room, as one step', () => {
    for (let i = 1; i <= 20; i++) {
      store().updateRoom(1, { x: i })
      later(16)
    }
    expect(getRoom(1).x).toBe(20)

    store().undo()
    expect(getRoom(1).x).toBe(0) // the whole drag, not one mouse move
  })

  it('drops the redo steps once a new change is made', () => {
    store().updateRoom(1, { name: 'A' })
    later()
    store().undo()
    later()
    store().updateRoom(1, { name: 'B' })

    expect(store().redo()).toBe(false)
    expect(getRoom(1).name).toBe('B')
  })

  it('undoes adding and removing rooms', () => {
    store().addRoom()
    expect(store().rooms).toHaveLength(3)
    later()
    store().removeRoom(1)
    expect(store().rooms).toHaveLength(2)

    store().undo()
    expect(store().rooms).toHaveLength(3)
    expect(getRoom(1)).toBeDefined()
    store().undo()
    expect(store().rooms).toHaveLength(2)
  })

  it('does not record selecting things or changing the unit', () => {
    store().selectRoom(1)
    store().setUnit('ft')
    store().setActiveView('3d')
    expect(store().undo()).toBe(false)
  })

  it('forgets history when a different design is opened', () => {
    store().updateRoom(1, { name: 'Edited' })
    later()
    store().loadRooms([{ ...getRoom(2) }])

    expect(store().undo()).toBe(false)
    expect(store().rooms).toHaveLength(1)
  })

  it('drops a selection that undo made impossible', () => {
    store().addRoom()
    const added = store().rooms[2].id
    store().selectRoom(added)
    later()

    store().undo()

    expect(getRoom(added)).toBeUndefined()
    expect(store().selectedRoomId).toBeNull()
    expect(store().selectedRoomIds).toEqual([])
  })

  it('keeps only the most recent hundred steps', () => {
    for (let i = 1; i <= 120; i++) {
      store().updateRoom(1, { x: i })
      later()
    }
    let steps = 0
    while (store().undo()) steps++
    expect(steps).toBe(100)
  })
})

describe('canUndo / canRedo', () => {
  it('start off, and follow the history as changes are made, undone and redone', () => {
    expect(store()).toMatchObject({ canUndo: false, canRedo: false })

    store().updateRoom(1, { name: 'A' })
    expect(store()).toMatchObject({ canUndo: true, canRedo: false })

    store().undo()
    expect(store()).toMatchObject({ canUndo: false, canRedo: true })

    store().redo()
    expect(store()).toMatchObject({ canUndo: true, canRedo: false })
  })

  it('clear when a different design is opened', () => {
    store().updateRoom(1, { name: 'A' })
    later()
    store().undo()
    store().loadRooms(store().rooms)
    expect(store()).toMatchObject({ canUndo: false, canRedo: false })
  })
})

describe('duplicateRoom', () => {
  function furnishedRoom() {
    store().addDoor(1, 'right') // a doorway shared with the bedroom
    store().addWindow(1, 'top')
    store().addFurniture(1, { type: 'bed', label: 'Bed', width: 1.6, depth: 2, height: 0.6, color: '#8ecae6' })
    store().addInteriorWall(1)
    const wallId = getRoom(1).interiorWalls[0].id
    store().addInteriorDoor(1, wallId)
  }

  it('adds an offset copy with its own name and selects it', () => {
    store().duplicateRoom(1)

    expect(store().rooms).toHaveLength(3)
    const copy = store().rooms[2]
    expect(copy).toMatchObject({ name: 'Living Room copy', x: 1, y: 1, width: 12, height: 10 })
    expect(copy.id).not.toBe(1)
    expect(store().selectedRoomId).toBe(copy.id)
  })

  it('gives everything inside the copy new ids, so shared doorways are not linked to it', () => {
    furnishedRoom()
    const original = getRoom(1)
    store().duplicateRoom(1)
    const copy = store().rooms[2]

    const ids = (room) => [
      ...room.doors.map((d) => d.id),
      ...room.windows.map((w) => w.id),
      ...room.furniture.map((f) => f.id),
      ...room.interiorWalls.flatMap((w) => [w.id, ...w.doors.map((d) => d.id)]),
    ]
    expect(copy.doors).toHaveLength(1)
    expect(copy.furniture).toHaveLength(1)
    expect(copy.interiorWalls[0].doors).toHaveLength(1)
    expect(ids(copy).filter((id) => ids(original).includes(id))).toEqual([])
  })

  it('leaves the original untouched, even when the copy is edited', () => {
    furnishedRoom()
    store().duplicateRoom(1)
    const copyId = store().rooms[2].id
    store().updateRoom(copyId, { name: 'Changed' })
    store().updateRoomColor(copyId, 'wallColor', '#123456')

    expect(getRoom(1).name).toBe('Living Room')
    expect(getRoom(1).wallColor).toBe('#f5f0eb')
  })

  it('ignores an unknown room', () => {
    store().duplicateRoom(999)
    expect(store().rooms).toHaveLength(2)
  })

  it('can be undone', () => {
    store().duplicateRoom(1)
    store().undo()
    expect(store().rooms).toHaveLength(2)
  })
})

describe('tidyUp', () => {
  it('moves rooms that are a few centimetres off, reports how many, and is one undo step', () => {
    useHouseStore.setState({ rooms: [{ ...getRoom(1) }, { ...getRoom(2), x: 12.06 }] })
    store().loadRooms(store().rooms)

    expect(store().tidyUp()).toBe(1)
    expect(getRoom(2).x).toBeCloseTo(12, 6)

    store().undo()
    expect(getRoom(2).x).toBeCloseTo(12.06, 6)
  })

  it('does nothing, and records nothing, when everything is already lined up', () => {
    expect(store().tidyUp()).toBe(0)
    expect(store().canUndo).toBe(false)
  })

  it('moves a shared doorway along with the room it sits in', () => {
    store().addDoor(1, 'right') // a doorway between the living room and the bedroom
    store().loadRooms(store().rooms)
    useHouseStore.setState({ rooms: store().rooms.map((r) => (r.id === 2 ? { ...r, x: 12.05, y: 0.04 } : r)) })

    store().tidyUp()

    const door = getRoom(2).doors[0]
    expect(getRoom(2).y).toBeCloseTo(0, 6)
    expect(door.wall).toBe('left')
    expect(door.offset).toBeCloseTo(0.5, 2) // still facing the doorway in the living room's wall
  })
})
