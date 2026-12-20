import { beforeEach, describe, expect, it } from 'vitest'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'
import { STAIR_REACH } from '../utils/stairs'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const levelOfRoom = (room) => room.level ?? 0
const onLevel = (n) => store().rooms.filter((r) => levelOfRoom(r) === n)

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms)
})

describe('addLevel', () => {
  it("adds a floor above whose rooms are the floor below's outlines, and switches to it", () => {
    store().addLevel()

    expect(onLevel(1)).toHaveLength(2)
    expect(store().activeLevel).toBe(1)
    const [upper] = onLevel(1)
    expect(upper).toMatchObject({ name: 'Living Room', x: 0, y: 0, width: 12, height: 10 })
    expect(upper.id).not.toBe(1)
  })

  it('leaves furniture, doors and windows behind', () => {
    store().addDoor(1, 'right')
    store().addWindow(1, 'top')
    store().addFurniture(1, { type: 'bed', label: 'Bed', width: 1.6, depth: 2, height: 0.6, color: '#8ecae6' })
    store().addLevel()

    const upper = onLevel(1).find((r) => r.name === 'Living Room')
    expect(upper).toMatchObject({ doors: [], windows: [], furniture: [], pictures: [], interiorWalls: [] })
    expect(onLevel(0).find((r) => r.name === 'Living Room').doors).toHaveLength(1) // the floor below is untouched
  })

  it('stacks a third floor on the second, up to the limit', () => {
    store().addLevel()
    store().addLevel()
    expect(onLevel(2)).toHaveLength(2)
    for (let i = 0; i < 10; i++) store().addLevel()
    expect(Math.max(...store().rooms.map(levelOfRoom))).toBe(5) // six floors at most
  })

  it('is one undo step', () => {
    store().addLevel()
    store().undo()
    expect(store().rooms).toHaveLength(2)
    expect(store().activeLevel).toBe(0)
  })
})

describe('setActiveLevel and selection', () => {
  it('switches floor, clears the selection, and never goes past the floors that exist', () => {
    store().addLevel()
    store().selectRoom(onLevel(1)[0].id)
    store().setActiveLevel(0)
    expect(store().activeLevel).toBe(0)
    expect(store().selectedRoomId).toBeNull()
    store().setActiveLevel(7)
    expect(store().activeLevel).toBe(1)
    store().setActiveLevel(-3)
    expect(store().activeLevel).toBe(0)
  })

  it('brings up the floor of a room that is picked, as happens when you click it in 3D', () => {
    store().addLevel()
    store().setActiveLevel(0)
    store().selectRoom(onLevel(1)[0].id)
    expect(store().activeLevel).toBe(1)
  })
})

describe('rooms are added to the floor being edited', () => {
  it('puts a new room and a new floor space on the active level', () => {
    store().addLevel()
    store().addRoom()
    store().addFloor()
    const added = store().rooms.slice(-2)
    expect(added.map(levelOfRoom)).toEqual([1, 1])
  })

  it('keeps the ground floor free of a level field', () => {
    store().addRoom()
    expect('level' in store().rooms.at(-1)).toBe(false)
  })

  it('copies a room onto the same floor as the original', () => {
    store().addLevel()
    store().duplicateRoom(onLevel(1)[0].id)
    expect(onLevel(1)).toHaveLength(3)
  })
})

describe('removeLevel', () => {
  it('takes a floor and its rooms out, and brings the floors above down', () => {
    store().addLevel()
    store().addLevel()
    store().removeLevel(1)
    expect(store().rooms).toHaveLength(4)
    expect(onLevel(1)).toHaveLength(2) // what was the third floor is now the second
    expect(Math.max(...store().rooms.map(levelOfRoom))).toBe(1)
  })

  it('takes the ground floor out and lets the floor above become it', () => {
    store().addLevel()
    store().removeLevel(0)
    expect(store().rooms).toHaveLength(2)
    expect(store().rooms.every((r) => !('level' in r))).toBe(true)
    expect(store().activeLevel).toBe(0)
  })

  it('will not remove the only floor', () => {
    store().removeLevel(0)
    expect(store().rooms).toHaveLength(2)
  })

  it('moves the active floor down when the one it was on goes', () => {
    store().addLevel()
    store().removeLevel(1)
    expect(store().activeLevel).toBe(0)
  })
})

describe('floors do not interact', () => {
  it('a doorway is not shared with a room directly above or below', () => {
    store().addLevel()
    const [upper] = onLevel(1)
    // a door on the upper living room's right wall must not mirror into the bedroom on the floor below
    store().addDoor(upper.id, 'right')
    expect(onLevel(0).find((r) => r.name === 'Bedroom').doors).toHaveLength(0)
    expect(onLevel(1).find((r) => r.name === 'Bedroom').doors).toHaveLength(1) // but it does, on its own floor
  })

  it('tidy up only lines rooms up with others on their own floor', () => {
    store().addLevel()
    store().setActiveLevel(1)
    useHouseStore.setState({ rooms: store().rooms.map((r) => (levelOfRoom(r) === 0 && r.name === 'Bedroom' ? { ...r, x: 12.07 } : r)) })
    expect(store().tidyUp()).toBe(1) // the ground-floor bedroom snaps to the ground-floor living room...
    expect(onLevel(0).find((r) => r.name === 'Bedroom').x).toBeCloseTo(12, 6)
    expect(onLevel(1).find((r) => r.name === 'Bedroom').x).toBe(12) // ...and the upper floor was left alone
  })
})

describe('stairs', () => {
  const stairsOf = (id) => store().rooms.find((r) => r.id === id).stairs ?? []

  it('adds a stair in the middle of a room, then edits and removes it', () => {
    store().addStairs(1)
    const [stair] = stairsOf(1)
    expect(stair).toMatchObject({ width: 1, length: 4.5, direction: 'n' })
    expect(stair.x).toBeGreaterThanOrEqual(0)

    store().updateStairs(1, stair.id, { direction: 'e', width: 1.2 })
    expect(stairsOf(1)[0]).toMatchObject({ direction: 'e', width: 1.2 })

    store().removeStairs(1, stair.id)
    expect(stairsOf(1)).toEqual([])
  })

  it('turns a stair into an L-shaped one with a landing, and back to a straight one', () => {
    store().addStairs(1)
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { turn: 'left', length: 2.4 })
    expect(stairsOf(1)[0]).toMatchObject({ turn: 'left', length: 2.4 })
    store().updateStairs(1, stair.id, { turn: null, length: 4.8 })
    expect(stairsOf(1)[0]).toMatchObject({ length: 4.8 })
    expect('turn' in stairsOf(1)[0]).toBe(false)
  })

  it('lets a stair be put outside its room, as far as the limit', () => {
    store().addStairs(1)
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { x: 14, y: -6 }) // out past the right-hand end of the 12 x 10 living room, and above it
    expect(stairsOf(1)[0]).toMatchObject({ x: 14, y: -6 })
    store().updateStairs(1, stair.id, { x: 999, y: 999 })
    expect(stairsOf(1)[0].x).toBe(12 + STAIR_REACH)
    expect(stairsOf(1)[0].y).toBe(10 + STAIR_REACH)
  })

  it('moves an outside stair with its room, and keeps it where it was put when the room is made smaller', () => {
    store().addStairs(1)
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { x: 12, y: 2 }) // against the outside of the living room's right-hand wall
    const room = store().rooms.find((r) => r.id === 1)
    const before = { x: room.x + 12, y: room.y + 2 }
    store().updateRoom(1, { x: room.x + 5 }) // the room is moved 5 m along
    const moved = store().rooms.find((r) => r.id === 1)
    expect(moved.x + stairsOf(1)[0].x).toBeCloseTo(before.x + 5, 9)
    expect(stairsOf(1)[0]).toMatchObject({ x: 12, y: 2 })

    store().updateRoom(1, { width: 8 })
    expect(stairsOf(1)[0]).toMatchObject({ x: 12, y: 2 }) // not pulled back in
  })

  it('leaves stairs alone when other things about the room change', () => {
    store().addStairs(1)
    const before = stairsOf(1)[0]
    store().updateRoom(1, { name: 'Lounge' })
    expect(stairsOf(1)[0]).toEqual(before)
  })

  it('puts stairs in a rotated room, in the room\'s own frame', () => {
    useHouseStore.setState({ rooms: store().rooms.map((r) => (r.id === 1 ? { ...r, rotation: 45 } : r)) })
    store().addStairs(1)
    expect(stairsOf(1)).toHaveLength(1)
    const [stair] = stairsOf(1)
    store().updateStairs(1, stair.id, { x: 999, y: 999 })
    expect(stairsOf(1)[0].x).toBe(12 + STAIR_REACH) // measured along the room's own sides, like everything else about it
  })

  it('is undoable, like any other edit', () => {
    store().addStairs(1)
    store().undo()
    expect(stairsOf(1)).toEqual([])
  })

  it('gives a copied room its own stairs, with new ids', () => {
    store().addStairs(1)
    store().duplicateRoom(1)
    const copy = store().rooms.at(-1)
    expect(copy.stairs).toHaveLength(1)
    expect(copy.stairs[0].id).not.toBe(stairsOf(1)[0].id)
  })

  it('leaves stairs off a new floor, which gets the opening instead', () => {
    store().addStairs(1)
    store().addLevel()
    const upstairs = store().rooms.find((r) => r.level === 1 && r.name === 'Living Room')
    expect(upstairs.stairs).toEqual([])
  })
})
