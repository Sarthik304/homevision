// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addOpeningAt, focusRoomName, menuTargetOf, planMenuItems, selectForMenu } from './planMenu'
import useHouseStore from '../store/useHouseStore'
import useToastStore from '../store/useToastStore'
import { twoRoomState } from '../test/fixtureRooms'
import { SCALE } from '../constants/floorPlan'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const room = (id) => store().rooms.find((r) => r.id === id)

const sofa = { type: 'sofa', label: 'Sofa', width: 2, depth: 1, height: 0.8, color: '#888888' }

// a stand-in for the Konva shape under the pointer: its custom attributes and (for a wall) its two end points in pixels
const shape = (attrs, points) => ({ getAttr: (name) => attrs[name], points: () => points })

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState(), activeView: '2d' }, true)
  store().loadRooms(store().rooms)
  useToastStore.getState().clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('menuTargetOf', () => {
  it('is the room when the shape under the pointer is not one that can be picked out', () => {
    expect(menuTargetOf(shape({}), 1)).toEqual({ kind: 'room', roomId: 1 })
    expect(menuTargetOf(null, 2)).toEqual({ kind: 'room', roomId: 2 })
  })

  it('is the piece of furniture, with the room it stands in', () => {
    expect(menuTargetOf(shape({ planKind: 'furniture', furnitureId: 'f9' }), 1)).toEqual({ kind: 'furniture', roomId: 1, furnitureId: 'f9' })
  })

  it('is a wall, with how far along it the pointer was and how long it is', () => {
    const wall = shape({ planKind: 'wall', wallKey: 'top' }, [0, 0, 200, 0])
    expect(menuTargetOf(wall, 1, { x: 50, y: 3 })).toEqual({ kind: 'wall', roomId: 1, wallKey: 'top', along: 50, lengthPx: 200 })
  })

  it('takes the middle of an inner wall when no pointer position is known (the keyboard)', () => {
    const wall = shape({ planKind: 'interior-wall', wallId: 'w1' }, [0, 100, 0, 300])
    expect(menuTargetOf(wall, 1)).toEqual({ kind: 'interior-wall', roomId: 1, wallId: 'w1', along: 100, lengthPx: 200 })
  })
})

describe('selectForMenu', () => {
  it('picks the room it was clicked in, and drops any other', () => {
    store().selectRoom(2)
    selectForMenu({ kind: 'room', roomId: 1 })
    expect(store().selectedRoomId).toBe(1)
    expect(store().selectedRoomIds).toEqual([1])
  })

  it('keeps several selected rooms together when one of them is clicked', () => {
    store().setSelectedRoomIds([1, 2])
    selectForMenu({ kind: 'room', roomId: 2 })
    expect(store().selectedRoomIds).toEqual([1, 2])
  })

  it('picks a piece of furniture along with the room it stands in', () => {
    store().addFurniture(1, sofa)
    const id = room(1).furniture[0].id
    store().selectRoom(2)
    selectForMenu({ kind: 'furniture', roomId: 1, furnitureId: id })
    expect(store().selectedRoomId).toBe(1)
    expect(store().selectedFurnitureId).toBe(id)
  })

  it('picks a wall of a room, and an inner wall', () => {
    selectForMenu({ kind: 'wall', roomId: 2, wallKey: 'left' })
    expect(store().selectedRoomId).toBe(2)
    expect(store().selectedBoundaryWallKey).toBe('left')
    store().addInteriorWall(1)
    const wallId = room(1).interiorWalls[0].id
    selectForMenu({ kind: 'interior-wall', roomId: 1, wallId })
    expect(store().selectedRoomId).toBe(1)
    expect(store().selectedInteriorWallId).toBe(wallId)
  })
})

describe('the menu for a room', () => {
  it('offers rename, duplicate, flip, copy and mirror, lock and delete, titled with the room name', () => {
    const { title, items } = planMenuItems({ kind: 'room', roomId: 1 })
    expect(title).toBe('Living Room')
    expect(items.map((i) => i.label)).toEqual(['Rename…', 'Duplicate', 'Flip left-right', 'Flip top-bottom', 'Copy and mirror to the right', 'Lock this room', 'Delete this room…'])
    expect(items.find((i) => i.key === 'duplicate').keys).toBe('Ctrl/Cmd + D')
    expect(items.find((i) => i.key === 'delete').danger).toBe(true)
  })

  it('locks and unlocks the room', () => {
    planMenuItems({ kind: 'room', roomId: 1 }).items.find((i) => i.key === 'lock').run()
    expect(room(1).locked).toBe(true)
    const again = planMenuItems({ kind: 'room', roomId: 1 })
    expect(again.items.find((i) => i.key === 'lock').label).toBe('Unlock this room')
    again.items.find((i) => i.key === 'lock').run()
    expect(room(1).locked).toBeFalsy()
  })

  it('duplicates the room', () => {
    planMenuItems({ kind: 'room', roomId: 1 }).items.find((i) => i.key === 'duplicate').run()
    expect(store().rooms).toHaveLength(3)
  })

  it('asks before deleting, and deletes only when told to go ahead', () => {
    selectForMenu({ kind: 'room', roomId: 2 })
    const del = planMenuItems({ kind: 'room', roomId: 2 }).items.find((i) => i.key === 'delete')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    del.run()
    expect(confirm).toHaveBeenCalledWith('Delete "Bedroom"? This can\'t be undone.')
    expect(store().rooms).toHaveLength(2)
    confirm.mockReturnValue(true)
    del.run()
    expect(store().rooms.map((r) => r.id)).toEqual([1])
  })

  it('greys out Delete on a locked room, saying why, and does not delete it even so', () => {
    store().setRoomLocked(1, true)
    selectForMenu({ kind: 'room', roomId: 1 })
    const del = planMenuItems({ kind: 'room', roomId: 1 }).items.find((i) => i.key === 'delete')
    expect(del.disabled).toBe('Unlock it first')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    del.run()
    expect(confirm).not.toHaveBeenCalled()
    expect(store().rooms).toHaveLength(2)
    expect(useToastStore.getState().toast.message).toBe('“Living Room” is locked — unlock it to delete it.')
  })

  it('has nothing to offer for a room that is no longer there', () => {
    expect(planMenuItems({ kind: 'room', roomId: 99 })).toEqual({ title: '', items: [] })
  })
})

describe('the menu for several selected rooms', () => {
  beforeEach(() => store().setSelectedRoomIds([1, 2]))

  it('is for all of them: lock them together, delete them together', () => {
    const { title, items } = planMenuItems({ kind: 'room', roomId: 1 })
    expect(title).toBe('2 rooms')
    expect(items.map((i) => i.label)).toEqual(['Lock these 2 rooms', 'Flip left-right', 'Flip top-bottom', 'Copy and mirror to the right', 'Delete these 2 rooms…'])
    items[0].run()
    expect(room(1).locked).toBe(true)
    expect(room(2).locked).toBe(true)
    const unlock = planMenuItems({ kind: 'room', roomId: 1 })
    expect(unlock.items[0].label).toBe('Unlock these 2 rooms')
    expect(unlock.items.find((i) => i.key === 'delete').disabled).toBe('Unlock them first')
    unlock.items[0].run()
    expect(room(1).locked).toBeFalsy()
    expect(room(2).locked).toBeFalsy()
  })

  it('deletes all of them once confirmed', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    planMenuItems({ kind: 'room', roomId: 2 }).items.find((i) => i.key === 'delete').run()
    expect(store().rooms).toHaveLength(0)
  })

  it('is the plain room menu for a room that is not one of the group', () => {
    store().addRoom()
    const third = store().rooms.find((r) => r.id !== 1 && r.id !== 2).id
    store().setSelectedRoomIds([1, 2])
    expect(planMenuItems({ kind: 'room', roomId: third }).items.map((i) => i.key)).toEqual(['rename', 'duplicate', 'flip-x', 'flip-y', 'copy-mirror', 'lock', 'delete'])
  })
})

describe('flipping and copying from the menu for a room', () => {
  const item = (key, target = { kind: 'room', roomId: 1 }) => planMenuItems(target).items.find((i) => i.key === key)

  it('flips the room left to right in place, in one undo step, and says so', () => {
    const before = store().rooms
    const x = room(1).x
    selectForMenu({ kind: 'room', roomId: 1 })
    item('flip-x').run()
    expect(room(1).x).toBe(x) // (a room flipped about its own middle stays where it is)
    expect(useToastStore.getState().toast.message).toBe('Flipped "Living Room" left to right. One undo takes it back.')
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
  })

  it('flips it top to bottom', () => {
    selectForMenu({ kind: 'room', roomId: 1 })
    item('flip-y').run()
    expect(useToastStore.getState().toast.message).toBe('Flipped "Living Room" top to bottom. One undo takes it back.')
  })

  it('copies a room mirrored to the right: a copy beside it that touches it, selected, with one undo to take it back', () => {
    const before = store().rooms
    selectForMenu({ kind: 'room', roomId: 1 })
    item('copy-mirror').run()
    expect(store().rooms).toHaveLength(3)
    const copy = store().rooms[2]
    expect(copy.name).toBe('Living Room (2)')
    expect(copy.x).toBe(12) // (the living room is 12 m wide, from x = 0)
    expect(store().selectedRoomIds).toEqual([copy.id])
    expect(useToastStore.getState().toast.message).toMatch(/^Made 1 copy, a mirror image of the original, side by side to the right\./)
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
  })

  it('works on the room that was clicked even when the menu is opened without picking it first', () => {
    store().selectRoom(2)
    item('copy-mirror', { kind: 'room', roomId: 1 }).run()
    expect(store().rooms.map((r) => r.name)).toContain('Living Room (2)')
    expect(store().rooms.map((r) => r.name)).not.toContain('Bedroom (2)')
  })

  it('greys out the flips for a locked room, saying why, but still lets it be copied (the copy starts unlocked)', () => {
    store().setRoomLocked(1, true)
    expect(item('flip-x').disabled).toBe('Unlock it first')
    expect(item('flip-y').disabled).toBe('Unlock it first')
    expect(item('copy-mirror').disabled).toBeUndefined()
    selectForMenu({ kind: 'room', roomId: 1 })
    item('flip-x').run() // (even run anyway, the store says no, and the room does not move)
    expect(useToastStore.getState().toast.message).toBe('"Living Room" is locked, so it cannot be flipped. Unlock it first.')
    item('copy-mirror').run()
    expect(store().rooms[2].locked).toBeUndefined()
  })

  it('flips an L-shaped room like any other, and says so in the toast', () => {
    store().updateRoom(2, { shape: 'L', notchWidth: 4, notchHeight: 4 })
    selectForMenu({ kind: 'room', roomId: 2 })
    item('flip-x', { kind: 'room', roomId: 2 }).run()
    expect(useToastStore.getState().toast.message).toBe('Flipped "Bedroom" left to right. One undo takes it back.')
    expect(store().rooms).toHaveLength(2)
    expect(store().rooms[1].rotation).toBe(270)
  })

  it('says why in the toast when an L-shaped room has lost the size of its corner and cannot be flipped', () => {
    store().updateRoom(2, { shape: 'L' })
    selectForMenu({ kind: 'room', roomId: 2 })
    item('flip-x', { kind: 'room', roomId: 2 }).run()
    expect(useToastStore.getState().toast.message).toMatch(/The L-shaped room 'Bedroom' has no size for its corner/)
    expect(store().rooms).toHaveLength(2)
  })

  it('does it for every room of a group when several are selected, and for the group only', () => {
    store().addRoom()
    const third = store().rooms[2].id
    store().setSelectedRoomIds([1, 2])
    const flipped = store().rooms
    planMenuItems({ kind: 'room', roomId: 1 }).items.find((i) => i.key === 'flip-x').run()
    expect(useToastStore.getState().toast.message).toBe('Flipped the 2 selected rooms left to right. One undo takes it back.')
    expect(store().rooms.find((r) => r.id === third)).toBe(flipped[2]) // (the third was not touched)
    planMenuItems({ kind: 'room', roomId: 1 }).items.find((i) => i.key === 'copy-mirror').run()
    expect(store().rooms).toHaveLength(5)
  })
})

describe('the menu for a piece of furniture', () => {
  let id
  beforeEach(() => {
    store().addFurniture(1, sofa)
    id = room(1).furniture[0].id
    selectForMenu({ kind: 'furniture', roomId: 1, furnitureId: id })
  })
  const target = () => ({ kind: 'furniture', roomId: 1, furnitureId: id })

  it('offers size and position, turn, duplicate and delete, titled with the piece', () => {
    const { title, items } = planMenuItems(target())
    expect(title).toBe('Sofa')
    expect(items.map((i) => i.label)).toEqual(['Size and position…', 'Turn a quarter', 'Duplicate', 'Delete Sofa…'])
  })

  it('opens the size panel through the function it is given', () => {
    const editFurniture = vi.fn()
    planMenuItems(target(), { editFurniture }).items[0].run()
    expect(editFurniture).toHaveBeenCalledTimes(1)
  })

  it('turns a quarter each time, round to nought again', () => {
    const turn = () => planMenuItems(target()).items.find((i) => i.key === 'turn').run()
    const rotation = () => room(1).furniture.find((f) => f.id === id).rotation
    const start = rotation() ?? 0
    turn()
    expect(rotation()).toBe((start + 90) % 360)
    turn()
    turn()
    turn()
    expect(rotation()).toBe(start % 360)
  })

  it('duplicates it', () => {
    planMenuItems(target()).items.find((i) => i.key === 'duplicate').run()
    expect(room(1).furniture).toHaveLength(2)
  })

  it('deletes it once confirmed, and not before', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const del = planMenuItems(target()).items.find((i) => i.key === 'delete')
    del.run()
    expect(room(1).furniture).toHaveLength(1)
    confirm.mockReturnValue(true)
    del.run()
    expect(room(1).furniture).toHaveLength(0)
  })

  it('has nothing to offer for a piece that is gone', () => {
    expect(planMenuItems({ kind: 'furniture', roomId: 1, furnitureId: 'nope' })).toEqual({ title: '', items: [] })
  })
})

describe('the menu for a wall', () => {
  it('offers a door and a window, for a wall of a room', () => {
    const { title, items } = planMenuItems({ kind: 'wall', roomId: 1, wallKey: 'top', along: 50, lengthPx: 240 })
    expect(title).toBe('Living Room: top wall')
    expect(items.map((i) => i.label)).toEqual(['Add a door here', 'Add a window here'])
  })

  it('adds Delete for an inner wall', () => {
    store().addInteriorWall(1)
    const wallId = room(1).interiorWalls[0].id
    const { title, items } = planMenuItems({ kind: 'interior-wall', roomId: 1, wallId, along: 10, lengthPx: 100 })
    expect(title).toBe('Living Room: inner wall')
    expect(items.map((i) => i.label)).toEqual(['Add a door here', 'Add a window here', 'Delete this wall…'])
  })

  it('deletes the inner wall that was clicked, once confirmed', () => {
    store().addInteriorWall(1)
    const wallId = room(1).interiorWalls[0].id
    selectForMenu({ kind: 'interior-wall', roomId: 1, wallId })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    planMenuItems({ kind: 'interior-wall', roomId: 1, wallId, along: 10, lengthPx: 100 }).items[2].run()
    expect(room(1).interiorWalls).toHaveLength(0)
  })
})

describe('adding a door or a window where the wall was clicked', () => {
  it('centres a door on the click and says what it did', () => {
    const lengthPx = 12 * SCALE
    const along = lengthPx * 0.25
    expect(addOpeningAt({ kind: 'wall', roomId: 1, wallKey: 'top', along, lengthPx }, 'doors')).toBe(true)
    expect(room(1).doors).toHaveLength(1)
    const door = room(1).doors[0]
    expect(door.wall).toBe('top')
    expect(door.offset).toBeCloseTo(0.25, 2)
    expect(useToastStore.getState().toast.message).toBe('Added a door to the top wall. Drag its round handle to slide it.')
  })

  it('keeps a window wholly on the wall when the click was right at its end', () => {
    const lengthPx = 12 * SCALE
    addOpeningAt({ kind: 'wall', roomId: 1, wallKey: 'bottom', along: 0, lengthPx }, 'windows')
    const win = room(1).windows[0]
    expect(win.offset).toBeGreaterThan(0)
    expect(win.offset).toBeLessThan(0.5)
    expect(win.offset - (win.width * SCALE) / 2 / lengthPx).toBeGreaterThan(-0.001)
    expect(useToastStore.getState().toast.message).toBe('Added a window to the bottom wall. Drag its round handle to slide it.')
  })

  it('puts one on an inner wall', () => {
    store().addInteriorWall(1)
    const wall = room(1).interiorWalls[0]
    expect(addOpeningAt({ kind: 'interior-wall', roomId: 1, wallId: wall.id, along: 30, lengthPx: 120 }, 'doors')).toBe(true)
    expect(room(1).interiorWalls[0].doors).toHaveLength(1)
    expect(useToastStore.getState().toast.message).toMatch(/inner wall/)
  })

  it('is one undo, door and position together', () => {
    addOpeningAt({ kind: 'wall', roomId: 1, wallKey: 'top', along: 60, lengthPx: 12 * SCALE }, 'doors')
    expect(room(1).doors).toHaveLength(1)
    store().undo()
    expect(room(1).doors).toHaveLength(0)
  })
})

describe('focusRoomName', () => {
  it('focuses the room name field of the side panel when it is there', async () => {
    document.body.innerHTML = '<input aria-label="Room name" value="Living Room" />'
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
      fn(0)
      return 1
    })
    focusRoomName()
    expect(document.activeElement).toBe(document.querySelector('input[aria-label="Room name"]'))
    frames.mockRestore()
    document.body.innerHTML = ''
  })

  it('gives up quietly when the field never turns up', () => {
    let calls = 0
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
      calls++
      if (calls < 100) fn(0)
      return 1
    })
    expect(() => focusRoomName()).not.toThrow()
    expect(calls).toBeLessThan(20)
  })
})
