import { beforeEach, describe, expect, it } from 'vitest'
import { defaultQuadCorners } from '../constants/quad'
import { FURNITURE_PRESETS } from '../constants/furniture'
import useHouseStore from './useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'

// Living Room (id 1) spans x:[0,12], Bedroom (id 2) spans x:[12,22], both y:[0,10] — flush along
// Living Room's right / Bedroom's left, the adjacency addDoor/updateDoor/resyncSharedDoors relies on.
const LIVING_ROOM_ID = 1
const BEDROOM_ID = 2

const initialState = useHouseStore.getState()

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
})

function getRoom(id) {
  return useHouseStore.getState().rooms.find((r) => r.id === id)
}

describe('startBlank', () => {
  it('empties the plot, back on the ground floor, with nothing selected', () => {
    useHouseStore.setState({ activeLevel: 1, selectedRoomId: LIVING_ROOM_ID, selectedRoomIds: [LIVING_ROOM_ID] })
    useHouseStore.getState().startBlank()
    const state = useHouseStore.getState()
    expect(state.rooms).toEqual([])
    expect(state.activeLevel).toBe(0)
    expect(state.selectedRoomId).toBeNull()
    expect(state.selectedRoomIds).toEqual([])
  })

  it('leaves nothing to undo back into the old plan, and the first room can be added after it', () => {
    useHouseStore.getState().startBlank()
    expect(useHouseStore.getState().canUndo).toBe(false)
    useHouseStore.getState().addRoomOfKind('living')
    expect(useHouseStore.getState().rooms).toHaveLength(1)
  })
})

describe('startTemplate', () => {
  it('replaces the plan with the ready-made home, on the ground floor, nothing selected, nothing to undo back into', () => {
    useHouseStore.setState({ activeLevel: 1, selectedRoomId: LIVING_ROOM_ID, selectedRoomIds: [LIVING_ROOM_ID] })
    expect(useHouseStore.getState().startTemplate('2bhk')).toBe(true)
    const state = useHouseStore.getState()
    expect(state.rooms).toHaveLength(10)
    expect(state.rooms.map((r) => r.name)).toContain('Passage')
    expect(state.activeLevel).toBe(0)
    expect(state.selectedRoomId).toBeNull()
    expect(state.canUndo).toBe(false)
  })

  it('looks at the middle of the plot, so a room added next starts out in view', () => {
    useHouseStore.getState().startTemplate('1bhk') // 20 x 30 ft
    const { viewCenter } = useHouseStore.getState()
    expect(viewCenter.x).toBeCloseTo(10 * 0.3048, 6)
    expect(viewCenter.y).toBeCloseTo(15 * 0.3048, 6)
  })

  it('gives each start its own rooms, and leaves the plan alone for a home nobody has', () => {
    useHouseStore.getState().startTemplate('3bhk')
    const first = useHouseStore.getState().rooms.map((r) => r.id)
    useHouseStore.getState().startTemplate('3bhk')
    expect(useHouseStore.getState().rooms.map((r) => r.id).filter((id) => first.includes(id))).toEqual([])
    const before = useHouseStore.getState().rooms
    expect(useHouseStore.getState().startTemplate('9bhk')).toBe(false)
    expect(useHouseStore.getState().rooms).toBe(before)
  })

  it('can be edited like any other plan: a room can be added and undone', () => {
    useHouseStore.getState().startTemplate('1bhk')
    useHouseStore.getState().addRoomOfKind('toilet')
    expect(useHouseStore.getState().rooms).toHaveLength(5)
    useHouseStore.getState().undo()
    expect(useHouseStore.getState().rooms).toHaveLength(4)
  })
})

describe('addRoomOfKind', () => {
  const blank = (unit) => {
    useHouseStore.getState().startBlank()
    useHouseStore.setState({ unit })
  }

  it('adds a named room of a sensible size in the plan\'s unit, selected and ready to be shown', () => {
    blank('ft')
    useHouseStore.getState().addRoomOfKind('bedroom')
    const { rooms, selectedRoomId, revealRoomId } = useHouseStore.getState()
    expect(rooms).toHaveLength(1)
    expect(rooms[0]).toMatchObject({ name: 'Bedroom', shape: 'rect' })
    expect(rooms[0].width).toBeCloseTo(12 * 0.3048, 6)
    expect(rooms[0].height).toBeCloseTo(12 * 0.3048, 6)
    expect(selectedRoomId).toBe(rooms[0].id)
    expect(revealRoomId).toBe(rooms[0].id)
  })

  it('uses metres when the plan is in metres', () => {
    blank('m')
    useHouseStore.getState().addRoomOfKind('living')
    expect(useHouseStore.getState().rooms[0]).toMatchObject({ name: 'Living room', width: 5, height: 4 })
  })

  it('numbers a second one of the same kind and never lands on the first', () => {
    blank('m')
    useHouseStore.getState().addRoomOfKind('bedroom')
    useHouseStore.getState().addRoomOfKind('bedroom')
    const [first, second] = useHouseStore.getState().rooms
    expect(second.name).toBe('Bedroom 2')
    const apart = second.x >= first.x + first.width - 1e-6 || second.x + second.width <= first.x + 1e-6 || second.y >= first.y + first.height - 1e-6 || second.y + second.height <= first.y + 1e-6
    expect(apart).toBe(true)
  })

  it('puts the room on the floor being edited', () => {
    blank('m')
    useHouseStore.getState().addRoomOfKind('kitchen')
    useHouseStore.getState().addLevel()
    useHouseStore.getState().addRoomOfKind('toilet')
    expect(useHouseStore.getState().rooms.find((r) => r.name === 'Toilet').level).toBe(1)
  })

  it('does nothing for a kind it does not know', () => {
    blank('m')
    useHouseStore.getState().addRoomOfKind('swimming-pool')
    expect(useHouseStore.getState().rooms).toEqual([])
  })
})

describe('toggleDimensionLines', () => {
  it('starts off and flips the measurements on the plan on and off', () => {
    expect(useHouseStore.getState().dimensionLines).toBe(false)
    useHouseStore.getState().toggleDimensionLines()
    expect(useHouseStore.getState().dimensionLines).toBe(true)
    useHouseStore.getState().toggleDimensionLines()
    expect(useHouseStore.getState().dimensionLines).toBe(false)
  })
})

describe('toggleRoomLabels', () => {
  it('starts on and flips the names and sizes on the plan off and on', () => {
    expect(useHouseStore.getState().roomLabels).toBe(true)
    useHouseStore.getState().toggleRoomLabels()
    expect(useHouseStore.getState().roomLabels).toBe(false)
    useHouseStore.getState().toggleRoomLabels()
    expect(useHouseStore.getState().roomLabels).toBe(true)
  })
})

describe('setLightTone', () => {
  it('starts neutral and takes warm and cold', () => {
    expect(useHouseStore.getState().lightTone).toBe('neutral')
    useHouseStore.getState().setLightTone('warm')
    expect(useHouseStore.getState().lightTone).toBe('warm')
    useHouseStore.getState().setLightTone('cold')
    expect(useHouseStore.getState().lightTone).toBe('cold')
  })

  it('ignores a colour it does not know', () => {
    useHouseStore.getState().setLightTone('warm')
    useHouseStore.getState().setLightTone('green')
    expect(useHouseStore.getState().lightTone).toBe('warm')
  })

  it('is independent of dark mode', () => {
    useHouseStore.getState().setLightTone('cold')
    useHouseStore.getState().toggleDarkMode()
    expect(useHouseStore.getState()).toMatchObject({ lightTone: 'cold', darkMode: true })
  })
})

describe('setUnit', () => {
  it('sets the display unit, with the app starting in feet', () => {
    expect(initialState.unit).toBe('ft') // the starting plan is drawn in feet
    useHouseStore.getState().setUnit('m')
    expect(useHouseStore.getState().unit).toBe('m')
    useHouseStore.getState().setUnit('ft')
    expect(useHouseStore.getState().unit).toBe('ft')
    useHouseStore.getState().setUnit('yd')
    expect(useHouseStore.getState().unit).toBe('yd')
  })
})

describe('addDoor', () => {
  it('mirrors a door into the adjacent room on the matching wall', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')

    const livingRoom = getRoom(LIVING_ROOM_ID)
    const bedroom = getRoom(BEDROOM_ID)
    expect(livingRoom.doors).toHaveLength(1)
    expect(bedroom.doors).toHaveLength(1)

    const doorId = livingRoom.doors[0].id
    expect(bedroom.doors[0].id).toBe(doorId)
    expect(bedroom.doors[0].wall).toBe('left')
    expect(bedroom.doors[0].offset).toBeCloseTo(0.5)
  })

  it('does not add a mirrored door on a wall with no adjacent room', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'left')
    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(1)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(0)
  })
})

describe('doors and windows of a named kind', () => {
  it('starts a door at its kind\'s size in metres on a metre plan, and tags it', () => {
    useHouseStore.getState().setUnit('m')
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'left', 'main')
    expect(getRoom(LIVING_ROOM_ID).doors[0]).toMatchObject({ preset: 'main', width: 1, wall: 'left' })
  })

  it('starts it at its kind\'s size in feet on a feet plan', () => {
    useHouseStore.getState().setUnit('ft')
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'left', 'toilet')
    expect(getRoom(LIVING_ROOM_ID).doors[0].width).toBeCloseTo(2.5 * 0.3048, 9)
  })

  it('gives a window its width, height and sill, and a French window the floor', () => {
    useHouseStore.getState().setUnit('m')
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, 'left', 'sliding')
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, 'top', 'french')
    const [sliding, french] = getRoom(LIVING_ROOM_ID).windows
    expect(sliding).toMatchObject({ preset: 'sliding', width: 1.8, height: 1.2, sill: 0.9 })
    expect(french).toMatchObject({ preset: 'french', width: 1.5, height: 2.1, sill: 0 })
  })

  it('still adds the plain door and window when no kind is given, or one nobody knows', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'left')
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'top', 'nonsense')
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, 'left')
    const room = getRoom(LIVING_ROOM_ID)
    room.doors.forEach((d) => {
      expect(d.width).toBe(0.9)
      expect(d.preset).toBeUndefined()
    })
    expect(room.windows[0]).toMatchObject({ width: 1.2, height: 1.2 })
    expect(room.windows[0].sill).toBeUndefined()
  })

  it('keeps a window\'s sill and kind the same in both rooms of a shared wall', () => {
    useHouseStore.getState().setUnit('m')
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, 'right', 'sliding')
    const id = getRoom(LIVING_ROOM_ID).windows[0].id
    expect(getRoom(BEDROOM_ID).windows[0]).toMatchObject({ id, preset: 'sliding', sill: 0.9 })
    useHouseStore.getState().updateWindow(BEDROOM_ID, id, { sill: 0.4 })
    expect(getRoom(LIVING_ROOM_ID).windows[0].sill).toBe(0.4)
  })
})

describe('updateDoor', () => {
  it('propagates an offset/width change to the mirrored half', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const doorId = getRoom(LIVING_ROOM_ID).doors[0].id

    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, doorId, { offset: 0.25, width: 1.2 })

    const bedroomDoor = getRoom(BEDROOM_ID).doors[0]
    expect(bedroomDoor.width).toBe(1.2)
    expect(bedroomDoor.offset).toBeCloseTo(0.25)
  })
})

describe('resyncSharedDoors (via updateRoom)', () => {
  it('re-centers the moved room\'s door onto its still-adjacent neighbor\'s door', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, getRoom(LIVING_ROOM_ID).doors[0].id, { offset: 0.3 })

    // slide Living Room down by 2m — its right wall (x=12) still lines up with Bedroom's left
    // wall, and the two still overlap in y, so the doorway is still shared
    useHouseStore.getState().updateRoom(LIVING_ROOM_ID, { y: 2 })

    const livingRoom = getRoom(LIVING_ROOM_ID)
    const bedroom = getRoom(BEDROOM_ID)
    // Bedroom (unmoved) stays the fixed reference at offset 0.3; Living Room recomputes its own
    // offset so the physical doorway position (world y = 0 + 0.3*10 = 3) stays put
    expect(bedroom.doors[0].offset).toBeCloseTo(0.3)
    expect(livingRoom.doors[0].offset).toBeCloseTo((3 - 2) / 10)
  })

  it('stops resyncing once the room is no longer adjacent to its old partner', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')

    useHouseStore.getState().updateRoom(LIVING_ROOM_ID, { x: 100, y: 100 })

    // no adjacent room anymore, so the door is left exactly as it was rather than erroring or
    // snapping to something unrelated
    expect(getRoom(LIVING_ROOM_ID).doors[0].offset).toBeCloseTo(0.5)
    expect(getRoom(LIVING_ROOM_ID).doors[0].wall).toBe('right')
  })
})

describe('removeDoor', () => {
  it('removes both halves of a shared door', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const doorId = getRoom(LIVING_ROOM_ID).doors[0].id

    useHouseStore.getState().removeDoor(LIVING_ROOM_ID, doorId)

    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(0)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(0)
  })

  it('also works called from the mirrored side, since it legitimately owns the same door id', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const doorId = getRoom(LIVING_ROOM_ID).doors[0].id

    useHouseStore.getState().removeDoor(BEDROOM_ID, doorId)

    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(0)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(0)
  })

  it('no-ops when roomId does not actually own doorId, instead of deleting it from wherever it is found', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const doorId = getRoom(LIVING_ROOM_ID).doors[0].id

    // Bedroom's own id (2) is a real room, but doorId here belongs to a door on Living Room/Bedroom
    // — simulate a caller passing a roomId that has nothing to do with this door at all
    useHouseStore.getState().removeDoor(999, doorId)

    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(1)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(1)
  })
})

describe('toggleWall closing a gap to a nearby room', () => {
  it('pulls the room flush against a nearby room when the facing wall is removed', () => {
    // pull Bedroom 0.4m away from Living Room's right edge (still within snap-close range)
    useHouseStore.getState().updateRoom(BEDROOM_ID, { x: 12.4 })

    useHouseStore.getState().toggleWall(LIVING_ROOM_ID, 'right')

    const livingRoom = getRoom(LIVING_ROOM_ID)
    expect(livingRoom.x).toBeCloseTo(0.4)
    expect(livingRoom.x + livingRoom.width).toBeCloseTo(getRoom(BEDROOM_ID).x)
  })

  it('leaves already-flush rooms untouched (no gap to close)', () => {
    useHouseStore.getState().toggleWall(LIVING_ROOM_ID, 'right')

    expect(getRoom(LIVING_ROOM_ID).x).toBe(0)
    expect(getRoom(BEDROOM_ID).x).toBe(12)
  })

  it('does not snap rooms that are farther apart than the tolerance', () => {
    useHouseStore.getState().updateRoom(BEDROOM_ID, { x: 20 }) // 8m gap, well beyond "nearby"

    useHouseStore.getState().toggleWall(LIVING_ROOM_ID, 'right')

    expect(getRoom(LIVING_ROOM_ID).x).toBe(0)
  })

  it('only closes the gap when the wall is being removed, not when re-adding it', () => {
    useHouseStore.getState().updateRoom(BEDROOM_ID, { x: 12.4 })
    useHouseStore.getState().toggleWall(LIVING_ROOM_ID, 'right') // removes it, snaps to x: 0.4

    useHouseStore.getState().toggleWall(LIVING_ROOM_ID, 'right') // re-adds it

    expect(getRoom(LIVING_ROOM_ID).x).toBeCloseTo(0.4) // stays snapped, doesn't move back
    expect(getRoom(LIVING_ROOM_ID).walls.right).toBe(true)
  })

  it('drops its own door on the removed wall without crashing the gap-close (pre-existing toggleWall behavior — it does not also clear the mirrored door on the neighbor)', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right') // rooms start flush, so this mirrors
    useHouseStore.getState().updateRoom(BEDROOM_ID, { x: 12.3 }) // now just a 0.3m gap

    useHouseStore.getState().toggleWall(LIVING_ROOM_ID, 'right')

    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(0)
    // gap still closes correctly regardless of the door bookkeeping above
    const livingRoom = getRoom(LIVING_ROOM_ID)
    expect(livingRoom.x + livingRoom.width).toBeCloseTo(getRoom(BEDROOM_ID).x)
  })
})

describe('adding a room', () => {
  const overlap = (a, b) => a.x < b.x + b.width - 1e-6 && a.x + a.width > b.x + 1e-6 && a.y < b.y + b.height - 1e-6 && a.y + a.height > b.y + 1e-6

  it('starts at a round size in the chosen unit: 12 ft, or 4 m', () => {
    useHouseStore.getState().setUnit('ft')
    useHouseStore.getState().addRoom()
    expect(useHouseStore.getState().rooms.at(-1)).toMatchObject({ width: 12 * 0.3048, height: 12 * 0.3048 })
    useHouseStore.getState().setUnit('m')
    useHouseStore.getState().addRoom()
    expect(useHouseStore.getState().rooms.at(-1)).toMatchObject({ width: 4, height: 4 })
  })

  it('goes in free space rather than on top of a room, even when the view is looking at one', () => {
    const living = getRoom(LIVING_ROOM_ID)
    useHouseStore.getState().setViewCenter(living.x + living.width / 2, living.y + living.height / 2)
    useHouseStore.getState().addRoom()
    const added = useHouseStore.getState().rooms.at(-1)
    useHouseStore.getState().rooms.slice(0, -1).forEach((room) => expect(overlap(added, room)).toBe(false))
  })

  it('goes exactly where the view is looking when that is free, and stays clear of every room however many are added', () => {
    useHouseStore.getState().setViewCenter(100, 100)
    useHouseStore.getState().addRoom()
    const first = useHouseStore.getState().rooms.at(-1)
    expect(first.x + first.width / 2).toBeCloseTo(100, 0)
    expect(first.y + first.height / 2).toBeCloseTo(100, 0)

    for (let i = 0; i < 6; i++) useHouseStore.getState().addRoom()
    const rooms = useHouseStore.getState().rooms
    rooms.forEach((a, i) => rooms.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)))
  })

  it('only keeps clear of the rooms on the floor being edited', () => {
    useHouseStore.getState().addLevel()
    const living = getRoom(LIVING_ROOM_ID)
    useHouseStore.getState().setViewCenter(living.x + living.width / 2, living.y + living.height / 2)
    useHouseStore.getState().addRoom()
    const added = useHouseStore.getState().rooms.at(-1)
    expect(added.level).toBe(useHouseStore.getState().activeLevel)
    // the new floor starts as the outline of the one below, so it is clear of those copies, not of the ground floor
    useHouseStore.getState().rooms.filter((room) => (room.level ?? 0) === added.level && room.id !== added.id).forEach((room) => expect(overlap(added, room)).toBe(false))
  })

  it('selects the new room, whatever was selected before', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    useHouseStore.getState().selectInteriorWall('w1')
    useHouseStore.getState().addRoom()
    const added = useHouseStore.getState().rooms.at(-1)
    expect(useHouseStore.getState()).toMatchObject({ selectedRoomId: added.id, selectedRoomIds: [added.id], selectedInteriorWallId: null })
    expect(useHouseStore.getState().revealRoomId).toBe(added.id) // so the 2D view can bring it into sight
  })

  it('does the same for an open area', () => {
    useHouseStore.getState().addFloor()
    const added = useHouseStore.getState().rooms.at(-1)
    expect(useHouseStore.getState()).toMatchObject({ selectedRoomId: added.id, selectedRoomIds: [added.id], revealRoomId: added.id })
    expect(Object.values(added.walls).some(Boolean)).toBe(false)
  })
})

describe('entity ids', () => {
  it('never collides across rapid, same-tick creations', () => {
    const store = useHouseStore.getState()
    store.addRoom('rect')
    store.addRoom('rect')
    store.addRoom('rect')

    const ids = useHouseStore.getState().rooms.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('selectRoom', () => {
  it('selecting a room keeps selectedRoomIds in sync as a one-element array', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    expect(useHouseStore.getState().selectedRoomIds).toEqual([LIVING_ROOM_ID])
  })

  it('deselecting (null) clears selectedRoomIds too', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    useHouseStore.getState().selectRoom(null)
    expect(useHouseStore.getState().selectedRoomIds).toEqual([])
  })

  it('clears any wall selection', () => {
    useHouseStore.getState().selectBoundaryWall('top')
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    expect(useHouseStore.getState().selectedBoundaryWallKey).toBeNull()
  })
})

describe('toggleRoomSelection', () => {
  it('adds an unselected room to the set, and mirrors it onto selectedRoomId while alone', () => {
    useHouseStore.getState().toggleRoomSelection(LIVING_ROOM_ID)
    expect(useHouseStore.getState().selectedRoomIds).toEqual([LIVING_ROOM_ID])
    expect(useHouseStore.getState().selectedRoomId).toBe(LIVING_ROOM_ID)
  })

  it('adding a second room clears selectedRoomId (no single-room detail editor while multi-selected)', () => {
    useHouseStore.getState().toggleRoomSelection(LIVING_ROOM_ID)
    useHouseStore.getState().toggleRoomSelection(BEDROOM_ID)

    expect(useHouseStore.getState().selectedRoomIds.sort()).toEqual([LIVING_ROOM_ID, BEDROOM_ID].sort())
    expect(useHouseStore.getState().selectedRoomId).toBeNull()
  })

  it('toggling an already-selected room removes just that one, leaving the rest', () => {
    useHouseStore.getState().toggleRoomSelection(LIVING_ROOM_ID)
    useHouseStore.getState().toggleRoomSelection(BEDROOM_ID)
    useHouseStore.getState().toggleRoomSelection(LIVING_ROOM_ID)

    expect(useHouseStore.getState().selectedRoomIds).toEqual([BEDROOM_ID])
    // back down to one room, so selectedRoomId re-syncs to it
    expect(useHouseStore.getState().selectedRoomId).toBe(BEDROOM_ID)
  })

  it('clears any wall selection', () => {
    useHouseStore.getState().selectInteriorWall(99)
    useHouseStore.getState().toggleRoomSelection(LIVING_ROOM_ID)
    expect(useHouseStore.getState().selectedInteriorWallId).toBeNull()
  })
})

describe('setSelectedRoomIds', () => {
  it('bulk-replaces the selection, e.g. after a marquee drag', () => {
    useHouseStore.getState().setSelectedRoomIds([LIVING_ROOM_ID, BEDROOM_ID])
    expect(useHouseStore.getState().selectedRoomIds.sort()).toEqual([LIVING_ROOM_ID, BEDROOM_ID].sort())
    expect(useHouseStore.getState().selectedRoomId).toBeNull()
  })

  it('mirrors a single-element list onto selectedRoomId', () => {
    useHouseStore.getState().setSelectedRoomIds([BEDROOM_ID])
    expect(useHouseStore.getState().selectedRoomId).toBe(BEDROOM_ID)
  })

  it('an empty list clears selectedRoomId', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    useHouseStore.getState().setSelectedRoomIds([])
    expect(useHouseStore.getState().selectedRoomId).toBeNull()
  })
})

describe('removeRoom', () => {
  it('drops the removed room from selectedRoomIds without touching the rest of the selection', () => {
    useHouseStore.getState().setSelectedRoomIds([LIVING_ROOM_ID, BEDROOM_ID])
    useHouseStore.getState().removeRoom(LIVING_ROOM_ID)

    expect(useHouseStore.getState().selectedRoomIds).toEqual([BEDROOM_ID])
  })
})

describe('loadRooms', () => {
  it('replaces the whole house and clears selection state tied to the previous rooms', () => {
    useHouseStore.getState().selectRoom(LIVING_ROOM_ID)
    useHouseStore.getState().selectBoundaryWall('top')

    const newRooms = [
      {
        id: 99,
        name: 'Loaded Room',
        x: 0,
        y: 0,
        width: 5,
        height: 5,
        wallColor: '#ffffff',
        floorColor: '#ffffff',
        walls: { top: true, bottom: true, left: true, right: true },
        wallColors: {},
        doors: [],
        windows: [],
        interiorWalls: [],
      },
    ]
    useHouseStore.getState().loadRooms(newRooms)

    const state = useHouseStore.getState()
    expect(state.rooms).toBe(newRooms)
    expect(state.selectedRoomId).toBeNull()
    expect(state.selectedRoomIds).toEqual([])
    expect(state.selectedBoundaryWallKey).toBeNull()
    expect(state.selectedInteriorWallId).toBeNull()
  })
})

describe('moveRoomsTo', () => {
  it('moves every room in the batch to its given position in one call', () => {
    useHouseStore.getState().moveRoomsTo([
      { id: LIVING_ROOM_ID, x: 5, y: 5 },
      { id: BEDROOM_ID, x: 50, y: 50 },
    ])

    expect(getRoom(LIVING_ROOM_ID)).toMatchObject({ x: 5, y: 5 })
    expect(getRoom(BEDROOM_ID)).toMatchObject({ x: 50, y: 50 })
  })

  it("re-centers a moved room's door onto its still-adjacent neighbor's door, same as updateRoom", () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, getRoom(LIVING_ROOM_ID).doors[0].id, { offset: 0.3 })

    // slide Living Room down by 2m via moveRoomsTo instead of updateRoom — same adjacency math
    useHouseStore.getState().moveRoomsTo([{ id: LIVING_ROOM_ID, x: 0, y: 2 }])

    const livingRoom = getRoom(LIVING_ROOM_ID)
    const bedroom = getRoom(BEDROOM_ID)
    expect(bedroom.doors[0].offset).toBeCloseTo(0.3)
    expect(livingRoom.doors[0].offset).toBeCloseTo((3 - 2) / 10)
  })

  it('resyncs doors for every room in the batch, not just the first', () => {
    useHouseStore.getState().addRoom('rect') // third room, no adjacency to either — id 3
    const thirdId = useHouseStore.getState().rooms[2].id
    useHouseStore.getState().updateRoom(thirdId, { x: 12, y: 20, width: 10, height: 10 })
    useHouseStore.getState().addDoor(thirdId, 'top') // no adjacent room on this wall

    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, getRoom(LIVING_ROOM_ID).doors[0].id, { offset: 0.3 })

    // move Living Room (has a shared door to resync) and the third room (doesn't) in the same call
    useHouseStore.getState().moveRoomsTo([
      { id: LIVING_ROOM_ID, x: 0, y: 2 },
      { id: thirdId, x: 12, y: 30 },
    ])

    expect(getRoom(LIVING_ROOM_ID).doors[0].offset).toBeCloseTo((3 - 2) / 10)
    expect(getRoom(BEDROOM_ID).doors[0].offset).toBeCloseTo(0.3)
    expect(getRoom(thirdId)).toMatchObject({ x: 12, y: 30 })
  })
})

describe('quad room shapes', () => {
  it('addRoom("quad") spawns a plain rectangle inscribed in its own box', () => {
    useHouseStore.getState().addRoom('quad')
    const quad = useHouseStore.getState().rooms.at(-1)
    expect(quad.shape).toBe('quad')
    expect(quad.corners).toEqual(defaultQuadCorners(quad.width, quad.height))
  })

  it('updateQuadCorner moves just the one corner', () => {
    useHouseStore.getState().addRoom('quad')
    const quad = useHouseStore.getState().rooms.at(-1)

    useHouseStore.getState().updateQuadCorner(quad.id, 'tl', { x: 2, y: 0 })

    const updated = getRoom(quad.id)
    expect(updated.corners.tl).toEqual({ x: 2, y: 0 })
    expect(updated.corners.tr).toEqual(quad.corners.tr) // untouched
  })

  it('resetQuadShape restores a plain rectangle', () => {
    useHouseStore.getState().addRoom('quad')
    const quad = useHouseStore.getState().rooms.at(-1)
    useHouseStore.getState().updateQuadCorner(quad.id, 'tl', { x: 3, y: 1 })

    useHouseStore.getState().resetQuadShape(quad.id)

    expect(getRoom(quad.id).corners).toEqual(defaultQuadCorners(quad.width, quad.height))
  })

  it('updateRoom rescales corners proportionally when the bounding box is resized', () => {
    useHouseStore.getState().addRoom('quad')
    const quad = useHouseStore.getState().rooms.at(-1)
    // pull the top-left corner in — a trapezoid narrower at the top
    useHouseStore.getState().updateQuadCorner(quad.id, 'tl', { x: 2, y: 0 })

    useHouseStore.getState().updateRoom(quad.id, { width: quad.width * 2, height: quad.height }) // double the width

    expect(getRoom(quad.id).corners.tl).toEqual({ x: 4, y: 0 }) // 2 scaled by 2
  })

  // Living Room (x 0-12) already sits flush against Bedroom (x 12-22) on its 'right': reshape it into a quad without
  // moving its box, optionally pulling its right-hand corners in so the wall is no longer against the Bedroom
  const makeLivingRoomAQuad = (cornerChanges = {}) =>
    useHouseStore.setState({
      rooms: useHouseStore.getState().rooms.map((r) =>
        r.id === LIVING_ROOM_ID ? { ...r, shape: 'quad', corners: { ...defaultQuadCorners(r.width, r.height), ...cornerChanges } } : r
      ),
    })

  it('mirrors a door into the room across a quad room wall that lies flush against it, as for a plain rect', () => {
    makeLivingRoomAQuad()
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')

    const [mine] = getRoom(LIVING_ROOM_ID).doors
    const [theirs] = getRoom(BEDROOM_ID).doors
    expect(theirs).toMatchObject({ id: mine.id, wall: 'left', width: mine.width })
    expect(theirs.offset).toBeCloseTo(0.5, 6) // the walls are the same height, so the middle of one is the middle of the other
  })

  it('keeps a door\'s "opens the other way" the same in both halves of a shared doorway', () => {
    makeLivingRoomAQuad()
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const [mine] = getRoom(LIVING_ROOM_ID).doors
    useHouseStore.getState().updateDoor(BEDROOM_ID, mine.id, { flip: true })
    expect(getRoom(LIVING_ROOM_ID).doors[0].flip).toBe(true)
    expect(getRoom(BEDROOM_ID).doors[0].flip).toBe(true)
    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, mine.id, { flip: false })
    expect(getRoom(BEDROOM_ID).doors[0].flip).toBe(false)
  })

  it('keeps the two halves of such a doorway together when either is moved, and removes both', () => {
    makeLivingRoomAQuad()
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const [mine] = getRoom(LIVING_ROOM_ID).doors

    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, mine.id, { offset: 0.2, width: 1.2 })
    // the quad's right wall runs top to bottom (tr to br) and the bedroom's left wall does too (top to bottom)
    expect(getRoom(BEDROOM_ID).doors[0]).toMatchObject({ width: 1.2 })
    expect(getRoom(BEDROOM_ID).doors[0].offset).toBeCloseTo(0.2, 6)

    useHouseStore.getState().removeDoor(BEDROOM_ID, mine.id)
    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(0)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(0)
  })

  it('finds the right place in the neighbour\'s wall when the walls are different lengths', () => {
    // the quad's right wall is its right edge from y = 2 down to y = 10 (8 m of it); the bedroom's left wall is 10 m
    makeLivingRoomAQuad({ tr: { x: 12, y: 2 } })
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right') // in the middle of the 8 m: at y = 6
    expect(getRoom(BEDROOM_ID).doors[0].offset).toBeCloseTo(0.6, 6) // y = 6 along the bedroom's 10 m
  })

  it('does not mirror a door across a quad room wall that has been pulled away from its neighbour', () => {
    makeLivingRoomAQuad({ tr: { x: 9, y: 0 }, br: { x: 9, y: 10 } })
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    expect(getRoom(LIVING_ROOM_ID).doors).toHaveLength(1)
    expect(getRoom(BEDROOM_ID).doors).toHaveLength(0)
  })

  it('turns the offset round where the two walls are measured in opposite directions', () => {
    // a quad's bottom wall runs right to left (br to bl), a plain room's top wall left to right
    makeLivingRoomAQuad()
    useHouseStore.setState({
      rooms: [
        ...useHouseStore.getState().rooms,
        { id: 99, name: 'Below', x: 0, y: 10, width: 12, height: 5, shape: 'rect', rotation: 0, walls: { top: true, right: true, bottom: true, left: true }, doors: [], windows: [], interiorWalls: [], furniture: [] },
      ],
    })
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'bottom')
    const [mine] = getRoom(LIVING_ROOM_ID).doors
    useHouseStore.getState().updateDoor(LIVING_ROOM_ID, mine.id, { offset: 0.25 }) // a quarter of the way in from the quad's right-hand corner
    expect(getRoom(99).doors[0]).toMatchObject({ id: mine.id, wall: 'top' })
    expect(getRoom(99).doors[0].offset).toBeCloseTo(0.75, 6) // so three quarters of the way along the plain room's top wall from its left
  })

  it('mirrors doors in a rotated room\'s walls too', () => {
    // a plain room beside a square one turned a quarter turn: still flush, wall to wall
    useHouseStore.setState({
      rooms: useHouseStore.getState().rooms.map((r) => (r.id === BEDROOM_ID ? { ...r, width: 10, height: 10, rotation: 90 } : r)),
    })
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const [theirs] = getRoom(BEDROOM_ID).doors
    expect(theirs).toBeDefined()
    expect(theirs.wall).toBe('bottom') // the bedroom's bottom wall faces west after a quarter turn clockwise
    expect(theirs.offset).toBeCloseTo(0.5, 6)
  })
})

describe('windows in a wall two rooms share', () => {
  const sharedWindow = () => {
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, 'right')
    return getRoom(LIVING_ROOM_ID).windows[0]
  }

  it('puts the same window into the neighbour\'s wall, as for a door', () => {
    const mine = sharedWindow()
    const theirs = getRoom(BEDROOM_ID).windows[0]
    expect(theirs).toMatchObject({ id: mine.id, wall: 'left', width: mine.width, height: mine.height })
    expect(theirs.offset).toBeCloseTo(0.5, 9)
  })

  it('keeps both halves together when one is moved or resized', () => {
    const mine = sharedWindow()
    useHouseStore.getState().updateWindow(LIVING_ROOM_ID, mine.id, { offset: 0.3, width: 2, height: 0.8 })
    expect(getRoom(BEDROOM_ID).windows[0]).toMatchObject({ width: 2, height: 0.8 })
    expect(getRoom(BEDROOM_ID).windows[0].offset).toBeCloseTo(0.3, 9)
    // and from the other side too
    useHouseStore.getState().updateWindow(BEDROOM_ID, mine.id, { offset: 0.7 })
    expect(getRoom(LIVING_ROOM_ID).windows[0].offset).toBeCloseTo(0.7, 9)
  })

  it('takes both halves out when one is removed', () => {
    const mine = sharedWindow()
    useHouseStore.getState().removeWindow(BEDROOM_ID, mine.id)
    expect(getRoom(LIVING_ROOM_ID).windows).toHaveLength(0)
    expect(getRoom(BEDROOM_ID).windows).toHaveLength(0)
  })

  it('leaves a window in a wall that nobody shares as one window', () => {
    useHouseStore.getState().addWindow(LIVING_ROOM_ID, 'top')
    expect(getRoom(LIVING_ROOM_ID).windows).toHaveLength(1)
    expect(getRoom(BEDROOM_ID).windows).toHaveLength(0)
    const [win] = getRoom(LIVING_ROOM_ID).windows
    useHouseStore.getState().updateWindow(LIVING_ROOM_ID, win.id, { width: 1.5 })
    expect(getRoom(LIVING_ROOM_ID).windows[0].width).toBe(1.5)
    useHouseStore.getState().removeWindow(LIVING_ROOM_ID, win.id)
    expect(getRoom(LIVING_ROOM_ID).windows).toHaveLength(0)
  })

  it('does nothing for a window that is not there, or a room that is not', () => {
    const before = useHouseStore.getState().rooms
    useHouseStore.getState().removeWindow(LIVING_ROOM_ID, 'nope')
    useHouseStore.getState().addWindow(12345, 'right')
    expect(useHouseStore.getState().rooms).toBe(before)
  })

  it('works across a four-sided room\'s flush wall, carrying the place along the wall', () => {
    useHouseStore.setState({
      rooms: useHouseStore.getState().rooms.map((r) => (r.id === LIVING_ROOM_ID ? { ...r, shape: 'quad', corners: defaultQuadCorners(r.width, r.height) } : r)),
    })
    const mine = sharedWindow()
    useHouseStore.getState().updateWindow(LIVING_ROOM_ID, mine.id, { offset: 0.2 })
    expect(getRoom(BEDROOM_ID).windows[0].offset).toBeCloseTo(0.2, 6)
  })

  it('does not mirror a picture, which hangs on one side of a wall only', () => {
    useHouseStore.getState().addPicture(LIVING_ROOM_ID, 'right', 'data:image/png;base64,AAAA')
    expect(getRoom(LIVING_ROOM_ID).pictures).toHaveLength(1)
    expect(getRoom(BEDROOM_ID).pictures ?? []).toHaveLength(0)
  })

  it('re-aligns both halves when a room is resized so the walls no longer line up the same', () => {
    const mine = sharedWindow()
    useHouseStore.getState().updateWindow(LIVING_ROOM_ID, mine.id, { offset: 0.25 }) // y = 2.5 along the 10 m wall
    useHouseStore.getState().updateRoom(BEDROOM_ID, { height: 20 }) // the bedroom's wall is now twice as long; its window must stay at y = 2.5
    expect(getRoom(BEDROOM_ID).windows[0].offset).toBeCloseTo(2.5 / 20, 6)
  })
})

describe('doors, windows and pictures on a wall', () => {
  const picture = 'data:image/png;base64,AAAA'
  const interiorWall = () => {
    useHouseStore.getState().addInteriorWall(LIVING_ROOM_ID)
    return getRoom(LIVING_ROOM_ID).interiorWalls.at(-1)
  }
  const wallOf = (id) => getRoom(LIVING_ROOM_ID).interiorWalls.find((w) => w.id === id)

  it('puts them on an interior wall when it is named by its id, and changes and removes them by their own id', () => {
    const wall = interiorWall()
    const { addDoor, updateDoor, removeDoor, addWindow, updateWindow, removeWindow, addPicture, updatePicture, removePicture } = useHouseStore.getState()
    addDoor(LIVING_ROOM_ID, wall.id)
    addWindow(LIVING_ROOM_ID, wall.id)
    addPicture(LIVING_ROOM_ID, wall.id, picture)
    expect(wallOf(wall.id)).toMatchObject({ doors: [{ width: 0.9 }], windows: [{ height: 1.2 }], pictures: [{ src: picture }] })
    expect(getRoom(LIVING_ROOM_ID).doors.some((d) => d.wall === wall.id)).toBe(false) // none of them in the room's own lists

    const [door] = wallOf(wall.id).doors
    const [win] = wallOf(wall.id).windows
    const [pic] = wallOf(wall.id).pictures
    updateDoor(LIVING_ROOM_ID, door.id, { width: 1.1 })
    updateWindow(LIVING_ROOM_ID, win.id, { height: 0.8 })
    updatePicture(LIVING_ROOM_ID, pic.id, { width: 0.7 })
    expect(wallOf(wall.id)).toMatchObject({ doors: [{ width: 1.1 }], windows: [{ height: 0.8 }], pictures: [{ width: 0.7 }] })

    removeDoor(LIVING_ROOM_ID, door.id)
    removeWindow(LIVING_ROOM_ID, win.id)
    removePicture(LIVING_ROOM_ID, pic.id)
    expect(wallOf(wall.id)).toMatchObject({ doors: [], windows: [], pictures: [] })
  })

  it('puts them in the room\'s own lists when the wall is named by its key, a picture noting which wall it hangs on', () => {
    useHouseStore.getState().addPicture(LIVING_ROOM_ID, 'top', picture)
    expect(getRoom(LIVING_ROOM_ID).pictures).toMatchObject([{ wall: 'top', src: picture }])
    const [pic] = getRoom(LIVING_ROOM_ID).pictures
    useHouseStore.getState().updatePicture(LIVING_ROOM_ID, pic.id, { bottom: 0.5 })
    expect(getRoom(LIVING_ROOM_ID).pictures[0].bottom).toBe(0.5)
    useHouseStore.getState().removePicture(LIVING_ROOM_ID, pic.id)
    expect(getRoom(LIVING_ROOM_ID).pictures).toEqual([])
  })

  it('keeps a boundary doorway through two rooms as one opening, whichever room it is changed or removed from', () => {
    useHouseStore.getState().addDoor(LIVING_ROOM_ID, 'right')
    const { id } = getRoom(LIVING_ROOM_ID).doors.at(-1)
    expect(getRoom(BEDROOM_ID).doors.some((d) => d.id === id)).toBe(true)
    useHouseStore.getState().updateDoor(BEDROOM_ID, id, { width: 1.3 })
    expect(getRoom(LIVING_ROOM_ID).doors.find((d) => d.id === id).width).toBe(1.3)
    useHouseStore.getState().removeDoor(BEDROOM_ID, id)
    expect(getRoom(LIVING_ROOM_ID).doors.some((d) => d.id === id)).toBe(false)
  })

  it('leaves the house exactly as it was when asked to remove something that is not there', () => {
    const before = useHouseStore.getState().rooms
    useHouseStore.getState().removeDoor(LIVING_ROOM_ID, 'nothing')
    useHouseStore.getState().removeWindow(LIVING_ROOM_ID, 'nothing')
    useHouseStore.getState().removePicture(LIVING_ROOM_ID, 'nothing')
    expect(useHouseStore.getState().rooms).toBe(before)
  })
})

describe('addFurniture: pieces that are not on the floor', () => {
  const preset = (type) => FURNITURE_PRESETS.find((p) => p.type === type)
  const added = (type, at) => {
    useHouseStore.getState().addFurniture(LIVING_ROOM_ID, preset(type), at)
    return getRoom(LIVING_ROOM_ID).furniture.at(-1)
  }

  it('puts a piece for the floor in the middle of the room, as it always did', () => {
    const room = getRoom(LIVING_ROOM_ID)
    const sofa = added('sofa')
    expect(sofa).toMatchObject({ type: 'sofa', rotation: 0 })
    expect(sofa.x).toBeCloseTo((room.width - 2) / 2)
    expect(sofa.y).toBeCloseTo((room.height - 0.9) / 2)
  })

  it('puts a wall piece against the top wall when it is added from the list', () => {
    const room = getRoom(LIVING_ROOM_ID)
    const ac = added('split-ac')
    expect(ac).toMatchObject({ type: 'split-ac', label: 'Split AC', rotation: 0, width: 0.9, depth: 0.25, height: 0.3 })
    expect(ac.y).toBeCloseTo(0.115) // (its back on the face of the wall, which is drawn half inside the room's edge)
    expect(ac.x).toBeCloseTo((room.width - 0.9) / 2)
  })

  it('puts a wall piece against the wall nearer where the floor was double-clicked, back to it', () => {
    const room = getRoom(LIVING_ROOM_ID)
    const low = added('split-ac', { x: 3, y: room.height - 1 })
    expect(low.y).toBeCloseTo(room.height - 0.115 - 0.25)
    expect(low.rotation).toBe(180)
    const high = added('curtain', { x: 6, y: 1 })
    expect(high.y).toBeCloseTo(0.115)
    expect(high.rotation).toBe(0)
  })

  it('puts a ceiling piece where it was dropped', () => {
    const fan = added('ceiling-fan', { x: 3, y: 4 })
    expect(fan).toMatchObject({ type: 'ceiling-fan', rotation: 0 })
    expect(fan.x).toBeCloseTo(3 - 0.6)
    expect(fan.y).toBeCloseTo(4 - 0.6)
  })
})

describe('duplicateFurniture', () => {
  const SOFA = { type: 'sofa', label: 'Sofa', width: 2, depth: 0.9, height: 0.8, color: '#888' }
  const addSofa = (at) => {
    useHouseStore.getState().addFurniture(LIVING_ROOM_ID, SOFA, at)
    return getRoom(LIVING_ROOM_ID).furniture.at(-1)
  }

  it('adds a copy a hand\'s width along, with the same size, colour and turn, and selects it', () => {
    const sofa = addSofa()
    useHouseStore.getState().updateFurniture(LIVING_ROOM_ID, sofa.id, { rotation: 90 })
    const copyId = useHouseStore.getState().duplicateFurniture(LIVING_ROOM_ID, sofa.id)

    const furniture = getRoom(LIVING_ROOM_ID).furniture
    expect(furniture).toHaveLength(2)
    const copy = furniture.find((f) => f.id === copyId)
    const original = furniture.find((f) => f.id === sofa.id)
    expect(copyId).not.toBe(sofa.id)
    expect(copy).toMatchObject({ type: 'sofa', label: 'Sofa', width: 2, depth: 0.9, height: 0.8, color: '#888', rotation: 90 })
    expect(copy.x).toBeCloseTo(original.x + 0.3)
    expect(copy.y).toBeCloseTo(original.y + 0.3)
    expect(useHouseStore.getState().selectedFurnitureId).toBe(copyId)
  })

  it('keeps the copy inside the room: at the far edge it goes the other way', () => {
    const sofa = addSofa({ x: 100, y: 100 }) // (clamped to the bottom-right corner)
    const room = getRoom(LIVING_ROOM_ID)
    expect(sofa.x).toBeCloseTo(room.width - 2)
    const copyId = useHouseStore.getState().duplicateFurniture(LIVING_ROOM_ID, sofa.id)
    const copy = getRoom(LIVING_ROOM_ID).furniture.find((f) => f.id === copyId)
    expect(copy.x).toBeCloseTo(sofa.x - 0.3)
    expect(copy.y).toBeCloseTo(sofa.y - 0.3)
    expect(copy.x + copy.width).toBeLessThanOrEqual(room.width)
    expect(copy.y + copy.depth).toBeLessThanOrEqual(room.height)
  })

  it('leaves the original untouched', () => {
    const sofa = addSofa()
    useHouseStore.getState().duplicateFurniture(LIVING_ROOM_ID, sofa.id)
    expect(getRoom(LIVING_ROOM_ID).furniture.find((f) => f.id === sofa.id)).toEqual(sofa)
  })

  it('does nothing for a piece or a room that is not there', () => {
    const before = useHouseStore.getState().rooms
    expect(useHouseStore.getState().duplicateFurniture(LIVING_ROOM_ID, 'nope')).toBeNull()
    expect(useHouseStore.getState().duplicateFurniture(999, 'nope')).toBeNull()
    expect(useHouseStore.getState().rooms).toEqual(before)
    expect(useHouseStore.getState().selectedFurnitureId).toBeNull()
  })
})

describe('north', () => {
  it('is not set until the person says, and is kept as whole degrees from 0 to 359', () => {
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().north).toBeNull()
    useHouseStore.getState().setNorth(40)
    expect(useHouseStore.getState().north).toBe(40)
    useHouseStore.getState().setNorth(-90)
    expect(useHouseStore.getState().north).toBe(270)
    useHouseStore.getState().setNorth(null)
    expect(useHouseStore.getState().north).toBeNull()
    useHouseStore.getState().setNorth('sideways')
    expect(useHouseStore.getState().north).toBeNull()
  })

  it('goes with the plan: a plan loaded with north has it, one loaded without clears it, and starting over forgets it', () => {
    useHouseStore.getState().loadRooms([], 90)
    expect(useHouseStore.getState().north).toBe(90)
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().north).toBeNull()
    useHouseStore.getState().setNorth(30)
    useHouseStore.getState().startOver()
    expect(useHouseStore.getState().north).toBeNull()
    useHouseStore.getState().setNorth(30)
    useHouseStore.getState().startBlank()
    expect(useHouseStore.getState().north).toBeNull()
  })
})

describe('locking a room', () => {
  it('sets and clears the lock, leaving an unlocked room exactly as it was (no locked key at all)', () => {
    const before = getRoom(LIVING_ROOM_ID)
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, true)
    expect(getRoom(LIVING_ROOM_ID).locked).toBe(true)
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, false)
    expect(getRoom(LIVING_ROOM_ID)).toEqual(before)
    expect('locked' in getRoom(LIVING_ROOM_ID)).toBe(false)
    expect(getRoom(BEDROOM_ID).locked).toBeUndefined() // the other room was never touched
  })

  it('can be undone like any other change', () => {
    useHouseStore.getState().loadRooms(twoRoomState().rooms) // (a fresh plan: nothing earlier to join this step)
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, true)
    useHouseStore.getState().undo()
    expect(getRoom(LIVING_ROOM_ID).locked).toBeUndefined()
  })

  it('keeps a locked room where it is when a group is moved, and moves the rest', () => {
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, true)
    useHouseStore.getState().moveRoomsTo([
      { id: LIVING_ROOM_ID, x: 5, y: 5 },
      { id: BEDROOM_ID, x: 20, y: 5 },
    ])
    expect([getRoom(LIVING_ROOM_ID).x, getRoom(LIVING_ROOM_ID).y]).toEqual([0, 0])
    expect([getRoom(BEDROOM_ID).x, getRoom(BEDROOM_ID).y]).toEqual([20, 5])
  })

  it('does not carry the lock into a copy of the room, nor into the outline of a new floor', () => {
    useHouseStore.getState().setRoomLocked(LIVING_ROOM_ID, true)
    useHouseStore.getState().duplicateRoom(LIVING_ROOM_ID)
    const copy = useHouseStore.getState().rooms.find((r) => r.name === 'Living Room copy')
    expect(copy).toBeDefined()
    expect('locked' in copy).toBe(false)
    expect(getRoom(LIVING_ROOM_ID).locked).toBe(true)

    useHouseStore.getState().addLevel()
    const upstairs = useHouseStore.getState().rooms.filter((r) => r.level === 1)
    expect(upstairs.length).toBeGreaterThan(0)
    upstairs.forEach((r) => expect('locked' in r).toBe(false))
  })

  it('is left alone by Tidy up: a locked room is not nudged', () => {
    useHouseStore.setState({ rooms: useHouseStore.getState().rooms.map((r) => (r.id === BEDROOM_ID ? { ...r, x: r.x + 0.1 } : r)) })
    useHouseStore.getState().setRoomLocked(BEDROOM_ID, true)
    expect(useHouseStore.getState().tidyUp()).toBe(0)
    expect(getRoom(BEDROOM_ID).x).toBeCloseTo(12.1, 6)
    useHouseStore.getState().setRoomLocked(BEDROOM_ID, false)
    expect(useHouseStore.getState().tidyUp()).toBe(1)
    expect(getRoom(BEDROOM_ID).x).toBeCloseTo(12, 6)
  })
})

describe('cutHeight (the dollhouse cutaway in 3D)', () => {
  it('is full walls (null) until the person lowers them, and is kept in metres from the lowest cut up to just under a full wall', () => {
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().cutHeight).toBeNull()
    useHouseStore.getState().setCutHeight(1.2)
    expect(useHouseStore.getState().cutHeight).toBe(1.2)
    useHouseStore.getState().setCutHeight(0.05)
    expect(useHouseStore.getState().cutHeight).toBe(0.3)
    useHouseStore.getState().setCutHeight(2.95)
    expect(useHouseStore.getState().cutHeight).toBe(2.95)
  })

  it('goes back to full walls when it is set to the full height, to null, or to nonsense', () => {
    useHouseStore.getState().setCutHeight(1.2)
    useHouseStore.getState().setCutHeight(3)
    expect(useHouseStore.getState().cutHeight).toBeNull()
    useHouseStore.getState().setCutHeight(1.2)
    useHouseStore.getState().setCutHeight(null)
    expect(useHouseStore.getState().cutHeight).toBeNull()
    useHouseStore.getState().setCutHeight(1.2)
    useHouseStore.getState().setCutHeight('low')
    expect(useHouseStore.getState().cutHeight).toBeNull()
  })

  it('goes with the plan: a plan loaded with a cut has it, one loaded without clears it, and starting over forgets it', () => {
    useHouseStore.getState().loadRooms([], null, 1.5)
    expect(useHouseStore.getState().cutHeight).toBe(1.5)
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().cutHeight).toBeNull()
    useHouseStore.getState().setCutHeight(1)
    useHouseStore.getState().startOver()
    expect(useHouseStore.getState().cutHeight).toBeNull()
    useHouseStore.getState().setCutHeight(1)
    useHouseStore.getState().startBlank()
    expect(useHouseStore.getState().cutHeight).toBeNull()
  })

  it('is not an edit of the house: it leaves the rooms (and so undo) alone', () => {
    useHouseStore.getState().loadRooms([])
    const before = useHouseStore.getState().rooms
    useHouseStore.getState().setCutHeight(1)
    expect(useHouseStore.getState().rooms).toBe(before)
    expect(useHouseStore.getState().canUndo).toBe(false)
  })
})

describe('plot (the land the house stands on)', () => {
  const PLOT = { x: -1, y: -1, width: 9.144, height: 12.192 }

  it('is no plot until one is set, and is kept in metres to the millimetre', () => {
    expect(useHouseStore.getState().plot).toBeNull()
    useHouseStore.getState().setPlot({ x: 0, y: 0.00049, width: 9.1441, height: 12 })
    expect(useHouseStore.getState().plot).toEqual({ x: 0, y: 0, width: 9.144, height: 12 })
  })

  it('keeps the sides to what a plot can be, and takes the plot away for nothing or nonsense', () => {
    useHouseStore.getState().setPlot({ x: 0, y: 0, width: 0.2, height: 5000 })
    expect(useHouseStore.getState().plot).toMatchObject({ width: 1, height: 1000 })
    useHouseStore.getState().setPlot(null)
    expect(useHouseStore.getState().plot).toBeNull()
    useHouseStore.getState().setPlot(PLOT)
    useHouseStore.getState().setPlot('big')
    expect(useHouseStore.getState().plot).toBeNull()
  })

  it('does nothing when the same plot is set again, so it is not a change', () => {
    useHouseStore.getState().setPlot(PLOT)
    const first = useHouseStore.getState().plot
    useHouseStore.getState().setPlot({ ...PLOT })
    expect(useHouseStore.getState().plot).toBe(first)
  })

  it('re-frames the views for a first plot, but not when its size or place is changed afterwards', () => {
    const version = () => useHouseStore.getState().layoutVersion
    const start = version()
    useHouseStore.getState().setPlot(PLOT)
    expect(version()).toBe(start + 1)
    useHouseStore.getState().setPlot({ ...PLOT, width: 12 })
    useHouseStore.getState().setPlot(PLOT)
    useHouseStore.getState().setPlot(null)
    expect(version()).toBe(start + 1)
  })

  it('goes with the plan: a plan loaded with a plot has it, one loaded without clears it', () => {
    useHouseStore.getState().loadRooms([], null, null, PLOT)
    expect(useHouseStore.getState().plot).toEqual(PLOT)
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().plot).toBeNull()
    useHouseStore.getState().loadRooms([], null, null, { x: 0, y: 0 })
    expect(useHouseStore.getState().plot).toBeNull()
  })

  it('is not an edit of the house: it leaves the rooms (and so undo) alone', () => {
    useHouseStore.getState().loadRooms([])
    const before = useHouseStore.getState().rooms
    useHouseStore.getState().setPlot(PLOT)
    expect(useHouseStore.getState().rooms).toBe(before)
    expect(useHouseStore.getState().canUndo).toBe(false)
  })

  it('starting over with the sample home leaves no plot, as the sample home has always been', () => {
    useHouseStore.getState().setPlot(PLOT)
    useHouseStore.getState().startOver()
    expect(useHouseStore.getState().plot).toBeNull()
  })

  it('a blank plan starts with a plot of the usual size, 30 x 40 ft (9 x 12 m on a metric plan), with the first room inside it', () => {
    useHouseStore.setState({ unit: 'ft' })
    useHouseStore.getState().startBlank()
    const feet = useHouseStore.getState().plot
    expect(feet.width).toBeCloseTo(9.144, 3)
    expect(feet.height).toBeCloseTo(12.192, 3)
    useHouseStore.setState({ unit: 'm' })
    useHouseStore.getState().startBlank()
    expect(useHouseStore.getState().plot).toMatchObject({ width: 9, height: 12 })
    useHouseStore.getState().addRoom()
    const [first] = useHouseStore.getState().rooms
    const plot = useHouseStore.getState().plot
    expect(first.x).toBeGreaterThanOrEqual(plot.x)
    expect(first.y).toBeGreaterThanOrEqual(plot.y)
    expect(first.x + first.width).toBeLessThanOrEqual(plot.x + plot.width)
    expect(first.y + first.height).toBeLessThanOrEqual(plot.y + plot.height)
  })

  it('every ready-made home starts on its own plot: 20 x 30 ft for the 1 BHK, and so on', () => {
    ;[['1bhk', 20, 30], ['2bhk', 30, 40], ['3bhk', 40, 50], ['4bhk', 40, 60]].forEach(([key, wide, deep]) => {
      useHouseStore.getState().startTemplate(key)
      const plot = useHouseStore.getState().plot
      expect(plot.x).toBe(0)
      expect(plot.y).toBe(0)
      expect(plot.width).toBeCloseTo(wide * 0.3048, 6)
      expect(plot.height).toBeCloseTo(deep * 0.3048, 6)
    })
    useHouseStore.getState().setPlot(PLOT)
    expect(useHouseStore.getState().startTemplate('9bhk')).toBe(false)
    expect(useHouseStore.getState().plot).toEqual(PLOT) // (a key nobody has changes nothing)
  })
})

describe('brief (what the person wants, written for their architect)', () => {
  it('is none (null) until something is written, and is kept cleaned', () => {
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().brief).toBeNull()
    useHouseStore.getState().setBrief({ adults: 2, mustHave: '  A pooja room  ', junk: 1 })
    expect(useHouseStore.getState().brief).toEqual({ adults: 2, mustHave: 'A pooja room' })
  })

  it('goes back to none when everything is cleared, or when it is nonsense', () => {
    useHouseStore.getState().setBrief({ adults: 2 })
    useHouseStore.getState().setBrief({ adults: '' })
    expect(useHouseStore.getState().brief).toBeNull()
    useHouseStore.getState().setBrief({ adults: 2 })
    useHouseStore.getState().setBrief('hello')
    expect(useHouseStore.getState().brief).toBeNull()
  })

  it('stays the same object when it is set to what it already says', () => {
    useHouseStore.getState().setBrief({ adults: 2, mustHave: 'Parking' })
    const before = useHouseStore.getState().brief
    useHouseStore.getState().setBrief({ mustHave: 'Parking ', adults: 2 })
    expect(useHouseStore.getState().brief).toBe(before)
  })

  it('goes with the plan: a plan loaded with a brief has it, one loaded without clears it, and starting over forgets it', () => {
    useHouseStore.getState().loadRooms([], null, null, null, { budget: 'About $200,000' })
    expect(useHouseStore.getState().brief).toEqual({ budget: 'About $200,000' })
    useHouseStore.getState().loadRooms([])
    expect(useHouseStore.getState().brief).toBeNull()
    useHouseStore.getState().setBrief({ adults: 1 })
    useHouseStore.getState().startOver()
    expect(useHouseStore.getState().brief).toBeNull()
    useHouseStore.getState().setBrief({ adults: 1 })
    useHouseStore.getState().startBlank()
    expect(useHouseStore.getState().brief).toBeNull()
  })

  it('is not an edit of the house: it leaves the rooms (and so undo) alone', () => {
    useHouseStore.getState().loadRooms([])
    const before = useHouseStore.getState().rooms
    useHouseStore.getState().setBrief({ adults: 1 })
    expect(useHouseStore.getState().rooms).toBe(before)
    expect(useHouseStore.getState().canUndo).toBe(false)
  })
})
