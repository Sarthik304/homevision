import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import useToastStore from './useToastStore'
import { twoRoomState } from '../test/fixtureRooms'
import { autoFurnish } from '../utils/autoFurnish'
import { addedText, setPieces } from '../utils/furnitureSet'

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
  useToastStore.getState().clear()
})

afterEach(() => vi.useRealTimers())

const bedroomSet = () => autoFurnish(getRoom(2)).pieces

describe('addFurnitureSet', () => {
  it('puts every piece in the room, each with an id of its own, and says so', () => {
    const pieces = bedroomSet()
    expect(pieces.length).toBeGreaterThan(3)
    expect(store().addFurnitureSet(2, pieces)).toEqual({ ok: true, added: pieces.length })
    const furniture = getRoom(2).furniture
    expect(furniture).toHaveLength(pieces.length)
    expect(new Set(furniture.map((f) => f.id)).size).toBe(pieces.length)
    expect(furniture.map((f) => f.label)).toEqual(pieces.map((p) => p.label))
    expect(furniture[0]).toMatchObject({ type: 'bed', x: pieces[0].x, y: pieces[0].y, rotation: pieces[0].rotation, width: pieces[0].width, depth: pieces[0].depth, height: pieces[0].height })
    expect(useToastStore.getState().toast.message).toBe(`Added ${pieces.length} pieces. Undo to take them back.`)
    expect(getRoom(1).furniture).toEqual([]) // (no other room is touched)
  })

  it('is one step in undo, even straight after another change, and redo brings it back', () => {
    store().updateRoom(2, { name: 'Guest Bedroom' })
    const pieces = bedroomSet()
    store().addFurnitureSet(2, pieces) // (within half a second of the rename: still a step of its own)
    expect(getRoom(2).furniture).toHaveLength(pieces.length)
    store().undo()
    expect(getRoom(2).furniture).toEqual([])
    expect(getRoom(2).name).toBe('Guest Bedroom')
    store().undo()
    expect(getRoom(2).name).toBe('Bedroom')
    store().redo()
    store().redo()
    expect(getRoom(2).furniture).toHaveLength(pieces.length)
  })

  it('is not joined to the change after it, either', () => {
    store().addFurnitureSet(2, bedroomSet())
    store().updateRoom(2, { name: 'Den' })
    store().undo()
    expect(getRoom(2).name).toBe('Bedroom')
    expect(getRoom(2).furniture.length).toBeGreaterThan(0)
    later()
  })

  it('keeps what the room already had, in front of the new pieces', () => {
    store().addFurniture(2, { type: 'chair', label: 'Chair', width: 0.5, depth: 0.5, height: 0.9, color: '#606c38' })
    later()
    const before = getRoom(2).furniture[0]
    store().addFurnitureSet(2, autoFurnish(getRoom(2)).pieces)
    expect(getRoom(2).furniture[0]).toEqual(before)
  })

  it('leaves a locked room, a room that is not there and an empty set alone', () => {
    store().setRoomLocked(2, true)
    later()
    const rooms = store().rooms
    expect(store().addFurnitureSet(2, bedroomSet())).toEqual({ ok: false, added: 0 })
    expect(store().addFurnitureSet(99, bedroomSet())).toEqual({ ok: false, added: 0 })
    store().setRoomLocked(2, false)
    expect(store().addFurnitureSet(2, [])).toEqual({ ok: false, added: 0 })
    expect(store().addFurnitureSet(2, undefined)).toEqual({ ok: false, added: 0 })
    expect(getRoom(2).furniture).toEqual([])
    expect(store().rooms).not.toBe(rooms) // (only the lock was undone)
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('takes in nothing that a set may not hold: people, cars, custom items, kinds nobody knows, sizes that are not numbers', () => {
    const ok = { type: 'bed', label: 'Bed', x: 1, y: 1, width: 1.6, depth: 2, height: 0.6, color: '#8ecae6', rotation: 0 }
    const result = store().addFurnitureSet(2, [
      ok,
      { ...ok, type: 'person-adult' },
      { ...ok, type: 'car' },
      { ...ok, type: 'tree' },
      { ...ok, type: 'custom' },
      { ...ok, type: 'hoverboard' },
      { ...ok, width: NaN },
      { ...ok, depth: 0 },
      null,
    ])
    expect(result).toEqual({ ok: true, added: 1 })
    expect(getRoom(2).furniture).toHaveLength(1)
    expect(useToastStore.getState().toast.message).toBe('Added 1 piece. Undo to take it back.')
  })
})

describe('setPieces and addedText', () => {
  it('fill in what a piece is missing from the catalogue, and keep the rest', () => {
    const [piece] = setPieces([{ type: 'sofa', x: 0.5, y: 0.5, width: 2, depth: 0.9, height: 0.8 }])
    expect(piece).toMatchObject({ type: 'sofa', label: 'Sofa', color: '#c77dff', rotation: 0 })
    expect(addedText(1)).toBe('Added 1 piece. Undo to take it back.')
    expect(addedText(5)).toBe('Added 5 pieces. Undo to take them back.')
  })
})
