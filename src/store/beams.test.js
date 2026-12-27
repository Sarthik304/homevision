// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useHouseStore from './useHouseStore'
import useColumnStore from './useColumnStore'
import { twoRoomState } from '../test/fixtureRooms'
import { MAX_BEAMS } from '../utils/structure'
import { sanitizeRooms } from '../utils/sanitizeRooms'
import { fromStoredPlan, toStoredPlan } from '../utils/storedPlan'
import { getDeletionTarget } from '../utils/selectionDeletion'
import { deleteTarget } from '../utils/deleteSelection'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z').getTime())
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms) // opening a design starts with an empty history
  useColumnStore.setState({ selectedColumnId: null, selectedBeamId: null })
})

afterEach(() => vi.useRealTimers())

describe('beams', () => {
  it('adds one across the room the long way and gives back its id', () => {
    const id = store().addBeam(1)
    expect(id).toBeTruthy()
    expect(getRoom(1).beams).toEqual([{ id, x1: 0, y1: 3.333, x2: 12, y2: 3.333, width: 0.23, depth: 0.3 }])
    expect(store().addBeam(99)).toBeNull()
  })

  it('adds one of a size it is given', () => {
    const id = store().addBeam(1, { width: 0.23, depth: 0.45 })
    expect(getRoom(1).beams.find((b) => b.id === id)).toMatchObject({ width: 0.23, depth: 0.45 })
  })

  it('adds a second one beside the first, not on top of it', () => {
    store().addBeam(1)
    store().addBeam(1)
    const [a, b] = getRoom(1).beams
    expect(Math.abs(a.y1 - b.y1)).toBeGreaterThanOrEqual(0.25)
  })

  it('changes the section and where it starts and ends, kept inside the room', () => {
    const id = store().addBeam(1)
    expect(store().updateBeam(1, id, { width: 0.3, depth: 0.6 })).toBe(true)
    expect(store().updateBeam(1, id, { x1: -4, y2: 99 })).toBe(true)
    expect(getRoom(1).beams[0]).toEqual({ id, x1: 0, y1: 3.333, x2: 12, y2: 10, width: 0.3, depth: 0.6 })
  })

  it('says no, and leaves the beam as it was, to a change that would leave it too short', () => {
    const id = store().addBeam(1)
    const before = getRoom(1).beams[0]
    expect(store().updateBeam(1, id, { x2: 0.1 })).toBe(false)
    expect(getRoom(1).beams[0]).toBe(before)
    expect(store().updateBeam(1, 'nope', { x2: 5 })).toBe(false)
    expect(store().updateBeam(99, id, { x2: 5 })).toBe(false)
  })

  it('copies a beam to a spot beside it, with an id of its own', () => {
    const id = store().addBeam(1)
    const copy = store().duplicateBeam(1, id)
    expect(copy).not.toBe(id)
    expect(getRoom(1).beams).toHaveLength(2)
    expect(store().duplicateBeam(1, 'nope')).toBeNull()
  })

  it('deletes a beam, and the room has no beams field when none is left', () => {
    const id = store().addBeam(1)
    store().removeBeam(1, id)
    expect('beams' in getRoom(1)).toBe(false)
  })

  it('stops at the most a room can hold, for adding and for copying', () => {
    for (let i = 0; i < MAX_BEAMS + 3; i++) store().addBeam(1)
    expect(getRoom(1).beams).toHaveLength(MAX_BEAMS)
    expect(store().addBeam(1)).toBeNull()
    expect(store().duplicateBeam(1, getRoom(1).beams[0].id)).toBeNull()
  })

  it('is undone as one step', () => {
    store().addBeam(1)
    store().undo()
    expect('beams' in getRoom(1)).toBe(false)
  })

  it('slides inside a room that is made smaller, keeping its length', () => {
    const id = store().addBeam(1)
    store().updateBeam(1, id, { x1: 5, x2: 11, y1: 3, y2: 3 })
    store().updateRoom(1, { width: 8 })
    expect(getRoom(1).beams[0]).toMatchObject({ x1: 2, x2: 8, y1: 3, y2: 3 })
  })

  it('is shortened to fit a room smaller than it is, and one squeezed out of the room is taken out with the field', () => {
    const id = store().addBeam(1)
    store().updateBeam(1, id, { x1: 0, x2: 11 })
    store().updateRoom(1, { width: 6 })
    expect(getRoom(1).beams[0]).toMatchObject({ x1: 0, x2: 6 })
    store().updateRoom(1, { width: 0.2 })
    expect('beams' in getRoom(1)).toBe(false)
  })

  it('goes with a copy of the room, with new ids, and is left off a new floor, which starts empty', () => {
    const id = store().addBeam(1)
    store().duplicateRoom(1)
    const copy = store().rooms.find((r) => r.name === 'Living Room copy')
    expect(copy.beams).toHaveLength(1)
    expect(copy.beams[0].id).not.toBe(id)
    expect(copy.beams[0]).toMatchObject({ x1: 0, x2: 12 })
    store().addLevel()
    const upstairs = store().rooms.filter((r) => r.level === 1)
    expect(upstairs.length).toBeGreaterThan(0)
    upstairs.forEach((r) => expect('beams' in r).toBe(false))
    expect(getRoom(1).beams).toHaveLength(1) // (the floor below keeps its beam)
  })

  it('goes with the plan: through a stored plan and back, and through the clean-up on load', () => {
    store().addBeam(1, { width: 0.23, depth: 0.45 })
    const back = sanitizeRooms(fromStoredPlan(toStoredPlan(store().rooms)).rooms)
    expect(back[0].beams).toEqual(store().rooms[0].beams)
    expect('beams' in back[1]).toBe(false)
  })
})

describe('which beam is picked, and deleting it', () => {
  it('is one pick with the column: choosing one lets go of the other', () => {
    const column = store().addColumn(1)
    const beam = store().addBeam(1)
    useColumnStore.getState().selectColumn(column)
    useColumnStore.getState().selectBeam(beam)
    expect(useColumnStore.getState()).toMatchObject({ selectedColumnId: null, selectedBeamId: beam })
    useColumnStore.getState().selectColumn(column)
    expect(useColumnStore.getState()).toMatchObject({ selectedColumnId: column, selectedBeamId: null })
    useColumnStore.getState().selectBeam(null) // (letting go of nothing leaves the column)
    expect(useColumnStore.getState().selectedColumnId).toBe(column)
  })

  it('lets go of the beam when anything else is picked, or another room', () => {
    const id = store().addBeam(1)
    store().selectRoom(1)
    useColumnStore.getState().selectBeam(id)
    store().selectRoom(1) // (the same room again keeps it)
    expect(useColumnStore.getState().selectedBeamId).toBe(id)
    store().selectFurniture('x')
    expect(useColumnStore.getState().selectedBeamId).toBeNull()
    useColumnStore.getState().selectBeam(id)
    store().selectBoundaryWall('top')
    expect(useColumnStore.getState().selectedBeamId).toBeNull()
    useColumnStore.getState().selectBeam(id)
    store().selectRoom(2)
    expect(useColumnStore.getState().selectedBeamId).toBeNull()
  })

  it('is what Delete would take away, asking first, and the beam is gone when it is confirmed', () => {
    const id = store().addBeam(1)
    store().selectRoom(1)
    const target = getDeletionTarget({ ...store(), selectedBeamId: id })
    expect(target).toMatchObject({ kind: 'beam', roomId: 1, beamId: id })
    expect(target.message).toBe('Delete this beam from "Living Room"? This can\'t be undone.')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    expect(deleteTarget(store(), target)).toBe(true)
    expect('beams' in getRoom(1)).toBe(false)
    expect(getDeletionTarget({ ...store(), selectedBeamId: id }).kind).toBe('rooms') // (a beam that is gone is not a target any more)
  })

  it('says no when the answer is no', () => {
    const id = store().addBeam(1)
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    expect(deleteTarget(store(), getDeletionTarget({ ...store(), selectedBeamId: id }))).toBe(false)
    expect(getRoom(1).beams).toHaveLength(1)
  })
})
