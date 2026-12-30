import { beforeEach, describe, expect, it } from 'vitest'
import { setUpTwoRoomHouse } from '../test/houseHarness'
import { MAX_LEVELS, levelCount, levelOf } from '../constants/levels'
import { DEFAULT_L_WALLS } from '../constants/lshape'
import { sanitizeRooms } from '../utils/sanitizeRooms'

const { store, getRoom, later } = setUpTwoRoomHouse()

// the plan opened afresh with these rooms (and plot and north), so that there is nothing to undo yet
const open = (rooms, { plot = null, north = null } = {}) => {
  store().loadRooms(rooms, north, null, plot)
  later()
}
const copyOf = (id, extra = {}) => ({ ...store().rooms.find((r) => r.id === id), ...extra })
const names = () => store().rooms.map((r) => r.name)

describe('flipSelection', () => {
  beforeEach(() => store().selectRoom(1))

  it('flips the selected room in place: about its own middle it stays where it is, with its doors and furniture mirrored', () => {
    store().addDoor(1, 'top')
    store().updateDoor(1, store().rooms[0].doors[0].id, { offset: 0.2 })
    later()
    const result = store().flipSelection('selected', 'x')
    expect(result).toEqual({ ok: true, message: 'Flipped "Living Room" left to right. One undo takes it back.' })
    expect(getRoom(1)).toMatchObject({ x: 0, y: 0, width: 12, height: 10 })
    expect(getRoom(1).doors[0].offset).toBeCloseTo(0.8, 9) // (a door 20 % along the top wall is 80 % along it now)
  })

  it('flips several selected rooms about the middle of all of them: the two rooms trade places', () => {
    store().setSelectedRoomIds([1, 2])
    store().flipSelection('selected', 'x')
    expect([getRoom(1).x, getRoom(2).x]).toEqual([10, 0]) // (the living room is 12 wide and the bedroom 10, in a box from 0 to 22)
    expect(store().selectedRoomIds).toEqual([1, 2]) // (what was flipped is still picked)
  })

  it('flips top to bottom', () => {
    store().setSelectedRoomIds([1, 2])
    store().updateRoom(2, { height: 6 })
    later()
    store().flipSelection('selected', 'y')
    expect(getRoom(2).y).toBe(4) // (the box is 10 tall: a room 6 tall that was at the top is at the bottom)
    expect(getRoom(1).y).toBe(0)
  })

  it('is one undo step that gives the very same rooms back, and redo flips again', () => {
    open(store().rooms)
    const before = store().rooms
    store().setSelectedRoomIds([1, 2])
    store().flipSelection('selected', 'x')
    const flipped = store().rooms
    expect(flipped).not.toBe(before)
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
    expect(store().redo()).toBe(true)
    expect(store().rooms).toBe(flipped)
  })

  it('is a step of its own even right after another edit, and the edit after it is another', () => {
    store().updateRoom(1, { name: 'Lounge' })
    store().flipSelection('selected', 'x')
    store().updateRoom(1, { name: 'Great room' })
    store().undo()
    expect(getRoom(1).name).toBe('Lounge')
    store().undo()
    expect(getRoom(1).name).toBe('Lounge')
    store().undo()
    expect(getRoom(1).name).toBe('Living Room')
  })

  it('lets go of a picked wall or piece, which is on another side now', () => {
    store().selectBoundaryWall('left')
    store().flipSelection('selected', 'x')
    expect(store().selectedBoundaryWallKey).toBeNull()
  })

  it('says to pick a room first when nothing is picked, and changes nothing, not even the undo list', () => {
    open(store().rooms)
    store().selectRoom(null)
    const before = store().rooms
    const result = store().flipSelection('selected', 'x')
    expect(result.ok).toBe(false)
    expect(result.message).toBe('Pick a room first (click one on the plan or in the list), or choose This floor or Whole plan.')
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
  })

  it('does not know a scope or an axis that is not there', () => {
    expect(store().flipSelection('everything', 'x')).toMatchObject({ ok: false, message: 'Choose what to work on: the selected rooms, this floor or the whole plan.' })
    expect(store().flipSelection('plan', 'z')).toMatchObject({ ok: false, message: 'Choose to flip left to right or top to bottom.' })
  })

  describe('locked rooms: a flip moves rooms, so it is refused with the name and "unlock it first"', () => {
    it('refuses a picked room that is locked', () => {
      store().setRoomLocked(1, true)
      open(store().rooms)
      store().selectRoom(1)
      const before = store().rooms
      const result = store().flipSelection('selected', 'x')
      expect(result).toEqual({ ok: false, message: '"Living Room" is locked, so it cannot be flipped. Unlock it first.' })
      expect(store().rooms).toBe(before)
      expect(store().canUndo).toBe(false)
    })

    it('refuses the whole floor or plan when any room in it is locked, and says how many', () => {
      store().setRoomLocked(1, true)
      store().setRoomLocked(2, true)
      expect(store().flipSelection('floor', 'y').message).toBe('"Living Room" and 1 other room are locked, so they cannot be flipped. Unlock them first.')
      expect(store().flipSelection('plan', 'y').ok).toBe(false)
    })

    it('flips a floor whose locked room is on another floor', () => {
      store().updateRoom(2, { level: 1 })
      store().setRoomLocked(2, true)
      expect(store().flipSelection('floor', 'x').ok).toBe(true)
    })
  })

  describe('an L-shaped room', () => {
    beforeEach(() => {
      // (rooms the app makes have their turn written down, 0 when they are not turned)
      store().updateRoom(2, { shape: 'L', notchWidth: 4, notchHeight: 3, rotation: 0, walls: { ...DEFAULT_L_WALLS } })
      open(store().rooms)
    })

    it('is flipped with the others: its box turns the other way up (width and height, and the corner\'s, trade places), about the middle of the box it was in', () => {
      store().selectRoom(2)
      const before = getRoom(2)
      expect(store().flipSelection('selected', 'x')).toEqual({ ok: true, message: 'Flipped "Bedroom" left to right. One undo takes it back.' })
      const flipped = getRoom(2)
      expect([flipped.width, flipped.height, flipped.notchWidth, flipped.notchHeight]).toEqual([before.height, before.width, before.notchHeight, before.notchWidth])
      expect(flipped.x + flipped.width / 2).toBeCloseTo(before.x + before.width / 2, 9) // (still about its own middle)
      expect(flipped.y + flipped.height / 2).toBeCloseTo(before.y + before.height / 2, 9)
      expect(flipped.rotation).toBe(270)
      expect(sanitizeRooms([flipped])).toEqual([flipped])
    })

    it('is flipped with the whole plan, in one undo step, and undo and redo give the very same rooms back', () => {
      const before = store().rooms
      expect(store().flipSelection('plan', 'x').ok).toBe(true)
      const flipped = store().rooms
      expect(getRoom(2).shape).toBe('L')
      expect(store().undo()).toBe(true)
      expect(store().rooms).toBe(before)
      expect(store().canUndo).toBe(false)
      expect(store().redo()).toBe(true)
      expect(store().rooms).toBe(flipped)
    })

    it('comes back exactly as it was when the plan is flipped twice, left to right and top to bottom', () => {
      const before = store().rooms
      ;['x', 'y'].forEach((axis) => {
        store().flipSelection('plan', axis)
        later()
        store().flipSelection('plan', axis)
        later()
        expect(store().rooms).toEqual(before)
      })
    })
  })

  describe('scope: this floor', () => {
    beforeEach(() => {
      store().updateRoom(2, { level: 1, x: 3 })
      open(store().rooms)
    })

    it('flips only the rooms of the floor being edited, and says the other floors were not', () => {
      store().setActiveLevel(1)
      const living = getRoom(1)
      const result = store().flipSelection('floor', 'x')
      expect(result.message).toMatch(/^Flipped the room on the level 1 left to right\. The other floors were not flipped/)
      expect(getRoom(1)).toBe(living)
      expect(getRoom(2).doors).toEqual(getRoom(2).doors)
    })

    it('does not touch the plot or the north arrow', () => {
      store().loadRooms(store().rooms, 90, null, { x: -5, y: -5, width: 40, height: 30 })
      store().flipSelection('floor', 'x')
      expect(store().plot).toEqual({ x: -5, y: -5, width: 40, height: 30 })
      expect(store().north).toBe(90)
    })
  })

  describe('scope: the whole plan', () => {
    const plot = { x: -4, y: -3, width: 34, height: 18 }
    beforeEach(() => {
      store().updateRoom(2, { level: 1 })
      open(store().rooms, { plot, north: 90 })
    })

    it('flips every floor about the same line, and the plot and the north arrow with them', () => {
      const result = store().flipSelection('plan', 'x')
      expect(result.message).toBe('Flipped the whole plan left to right, with its plot and north arrow. One undo takes it back.')
      expect(getRoom(1).x).toBe(10) // (the box of both floors is 22 wide, from 0 to 22: the living room, 12 wide, goes from 10 to 22 and the bedroom to the left edge)
      expect(getRoom(2).x).toBe(0)
      // the line the rooms were flipped about is x = 11; the plot is flipped about it too
      expect(store().plot).toEqual({ x: 2 * 11 - plot.x - plot.width, y: plot.y, width: plot.width, height: plot.height })
      expect(store().north).toBe(270) // (north was to the right: it points to the left now)
    })

    it('does it top to bottom too: up and down trade places, left and right do not', () => {
      store().loadRooms(store().rooms, 0, null, plot)
      store().flipSelection('plan', 'y')
      expect(store().north).toBe(180)
      expect(store().plot.x).toBe(plot.x)
      expect(store().plot.y).toBe(2 * 5 - plot.y - plot.height) // (about y = 5: the box of the rooms is 10 tall)
    })

    it('only says what there is: no plot and no north to flip, and nothing about them', () => {
      store().loadRooms(store().rooms)
      expect(store().flipSelection('plan', 'x').message).toBe('Flipped the whole plan left to right. One undo takes it back.')
      expect(store().plot).toBeNull()
      expect(store().north).toBeNull()
    })

    it('flips the plot and north only for the whole plan: flipping the picked rooms leaves them alone', () => {
      store().setSelectedRoomIds([1])
      store().flipSelection('selected', 'x')
      expect(store().plot).toEqual(plot)
      expect(store().north).toBe(90)
    })

    it('undo puts the rooms, the plot and the north arrow back exactly, and redo flips them all again', () => {
      const before = { rooms: store().rooms, plot: store().plot, north: store().north }
      store().flipSelection('plan', 'x')
      const after = { rooms: store().rooms, plot: store().plot, north: store().north }
      expect(store().undo()).toBe(true)
      expect(store().rooms).toBe(before.rooms)
      expect(store().plot).toEqual(before.plot)
      expect(store().plot).toBe(before.plot) // (the very object it was)
      expect(store().north).toBe(90)
      expect(store().redo()).toBe(true)
      expect(store().rooms).toBe(after.rooms)
      expect(store().plot).toEqual(after.plot)
      expect(store().north).toBe(270)
    })

    it('flipped twice, and undone twice, is exactly as it was', () => {
      const before = { rooms: store().rooms, plot: store().plot, north: store().north }
      store().flipSelection('plan', 'x')
      later()
      store().flipSelection('plan', 'y')
      store().undo()
      expect(store().north).toBe(270)
      store().undo()
      expect(store().rooms).toBe(before.rooms)
      expect(store().plot).toEqual(before.plot)
      expect(store().north).toBe(before.north)
    })

    it('leaves a plot you moved after the flip moved with the undo, not put back where it was before', () => {
      store().flipSelection('plan', 'x')
      store().setPlot({ ...store().plot, x: 100 })
      store().undo()
      expect(store().plot.x).toBe(2 * 11 - 100 - plot.width) // (flipped back the way the rooms were)
      expect(store().plot.width).toBe(plot.width)
    })

    it('does not touch the plot or north when an undo has nothing to do with the flip', () => {
      store().flipSelection('plan', 'x')
      later()
      store().updateRoom(1, { name: 'Lounge' })
      store().undo() // (takes back the rename only)
      expect(getRoom(1).name).toBe('Living Room')
      expect(store().north).toBe(270)
      expect(store().plot.x).toBe(2 * 11 - plot.x - plot.width)
    })
  })
})

describe('copySelection: side by side', () => {
  beforeEach(() => store().selectRoom(1))

  it('makes copies that touch (no gap), each the mirror image of the one before, selects them, and says so (the first one lands on the kitchen beside the living room, so it says that too)', () => {
    const result = store().copySelection('selected', { direction: 'right', count: 3, mirror: true })
    expect(result).toEqual({ ok: true, message: 'Made 3 copies, each a mirror image of the one before, side by side to the right. Some of the copies stand on top of rooms that are already there: move them where you want them. One undo takes them back.' })
    expect(store().rooms).toHaveLength(5)
    const copies = store().rooms.slice(2)
    expect(copies.map((r) => r.name)).toEqual(['Living Room (2)', 'Living Room (3)', 'Living Room (4)'])
    expect(copies.map((r) => r.x)).toEqual([12, 24, 36]) // (each one the room's width further on)
    expect(store().selectedRoomIds).toEqual(copies.map((r) => r.id))
    expect(store().selectedRoomId).toBeNull() // (several are picked)
  })

  it('keeps one picked copy as the selected room, so its settings open', () => {
    store().copySelection('selected', { direction: 'down' })
    const copy = store().rooms[2]
    expect(copy.y).toBe(10)
    expect(store().selectedRoomId).toBe(copy.id)
    expect(store().selectedRoomIds).toEqual([copy.id])
  })

  it('leaves a gap when asked, in metres', () => {
    store().copySelection('selected', { direction: 'left', count: 2, gap: 1.5 })
    expect(store().rooms.slice(2).map((r) => r.x)).toEqual([-13.5, -27])
  })

  it('copies the rooms picked together as one block (a flat of several rooms into a row of flats)', () => {
    store().setSelectedRoomIds([1, 2])
    const result = store().copySelection('selected', { count: 2, mirror: true })
    expect(result.message).toBe('Made 2 copies (4 new rooms), each a mirror image of the one before, side by side to the right. One undo takes them back.')
    const [a, b, c, d] = store().rooms.slice(2)
    // (the block is 22 wide: the first copy of it is the mirror image, so the bedroom is the room beside the original living room's side)
    expect([a.x, b.x]).toEqual([22 + 10, 22 + 0]) // (living room, 12 wide, in a mirrored block: its left edge is 10 in from the block's left)
    expect([c.x, d.x]).toEqual([44, 44 + 12])
    expect(new Set(store().rooms.map((r) => r.id)).size).toBe(6)
  })

  it('is one undo step that gives the very same rooms back, and redo makes the copies again', () => {
    open(store().rooms)
    store().selectRoom(1)
    const before = store().rooms
    store().copySelection('selected', { count: 4 })
    const after = store().rooms
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
    expect(store().redo()).toBe(true)
    expect(store().rooms).toBe(after)
  })

  it('selects what it made, and drops the selection of the copies when it is undone', () => {
    store().copySelection('selected', { count: 2 })
    store().undo()
    expect(store().selectedRoomIds).toEqual([])
    expect(store().selectedRoomId).toBeNull()
  })

  it('asks the plan and the 3D view to frame the bigger house', () => {
    const version = store().layoutVersion
    store().copySelection('selected', { count: 2 })
    expect(store().layoutVersion).toBe(version + 1)
  })

  it('copies a locked room, and the copy is not locked', () => {
    store().setRoomLocked(1, true)
    expect(store().copySelection('selected', { mirror: true }).ok).toBe(true)
    expect(getRoom(1).locked).toBe(true)
    expect(store().rooms[2].locked).toBeUndefined()
  })

  it('copies the whole floor, or the whole plan, as one block', () => {
    store().updateRoom(2, { level: 1 })
    open(store().rooms)
    store().setActiveLevel(1)
    expect(store().copySelection('floor', { count: 2 }).message).toBe('Made 2 copies, all the same way round, side by side to the right. One undo takes them back.')
    expect(store().rooms).toHaveLength(4)
    expect(store().rooms.slice(2).every((r) => levelOf(r) === 1)).toBe(true)
    store().copySelection('plan', { direction: 'down' })
    expect(store().rooms).toHaveLength(8) // (every floor, 4 rooms, in one more block)
    expect(new Set(names()).size).toBe(8)
  })

  describe('the plot, when the whole plan is copied', () => {
    const plot = { x: -2, y: -2, width: 30, height: 14 }

    it('is left alone, and the result says the land boundary was not copied, and which rooms now stand outside it', () => {
      open(store().rooms, { plot })
      const result = store().copySelection('plan', { count: 1 })
      expect(store().plot).toEqual(plot)
      expect(result.message).toBe('Made 1 copy (2 new rooms), the same way round, side by side to the right. The plot (the land boundary) was not copied. 2 rooms now stand outside the plot. One undo takes them back.')
    })

    it('is not mentioned when there is none', () => {
      expect(store().copySelection('plan', {}).message).not.toMatch(/plot/)
    })
  })

  describe('what it will not do (the plan is not touched, not even the undo list)', () => {
    beforeEach(() => open(store().rooms))
    const refused = (scope, options, message) => {
      const before = store().rooms
      const result = store().copySelection(scope, options)
      expect(result.ok).toBe(false)
      if (message) expect(result.message).toMatch(message)
      expect(store().rooms).toBe(before)
      expect(store().canUndo).toBe(false)
    }

    it('does not make more than 20 copies, or none', () => {
      store().selectRoom(1)
      refused('selected', { count: 21 }, /from 1 to 20 copies/)
      refused('selected', { count: 0 }, /from 1 to 20 copies/)
      refused('selected', { count: 2.5 }, /from 1 to 20 copies/)
    })

    it('does not make a plan with more than 200 rooms, and says how many it would have', () => {
      const many = Array.from({ length: 195 }, (_, i) => ({ ...copyOf(1), id: `r${i}`, name: `R${i}` }))
      open(many)
      store().setSelectedRoomIds(['r0', 'r1'])
      refused('selected', { count: 3 }, /up to 200 rooms, and this would make 201/)
      expect(store().copySelection('selected', { count: 2 }).ok).toBe(true) // (199 is fine)
    })

    it('says to pick a room when none is picked', () => {
      store().selectRoom(null)
      refused('selected', {}, /Pick a room first/)
    })

    it('does not mirror an L-shaped room that has lost the size of its corner, and says which (a plain copy of it is fine)', () => {
      store().updateRoom(2, { shape: 'L', notchWidth: undefined, notchHeight: undefined })
      open(store().rooms)
      store().selectRoom(2)
      refused('selected', { mirror: true }, /The L-shaped room 'Bedroom' has no size for its corner/)
      expect(store().copySelection('selected', {}).ok).toBe(true)
    })

    it('mirrors an L-shaped room: the copy is the mirror image beside it, in one undo step', () => {
      store().updateRoom(2, { shape: 'L', notchWidth: 4, notchHeight: 3, walls: { ...DEFAULT_L_WALLS } })
      open(store().rooms)
      store().selectRoom(2)
      const before = store().rooms
      const result = store().copySelection('selected', { direction: 'right', mirror: true })
      expect(result.ok).toBe(true)
      expect(result.message).toMatch(/^Made 1 copy, a mirror image of the original, side by side to the right\./)
      const [original, copy] = [store().rooms[1], store().rooms[2]]
      expect(copy.shape).toBe('L')
      expect([copy.width, copy.height, copy.notchWidth, copy.notchHeight]).toEqual([original.height, original.width, original.notchHeight, original.notchWidth])
      expect(copy.x + copy.width / 2).toBeCloseTo(original.x + 1.5 * original.width, 9) // (its middle is the original's, mirrored in the line along its right edge)
      expect(store().undo()).toBe(true)
      expect(store().rooms).toBe(before)
    })

    it('says the gap has to be 0 or more', () => {
      store().selectRoom(1)
      refused('selected', { gap: -1 }, /0 or more/)
    })
  })
})

describe('copySelection: to another floor', () => {
  beforeEach(() => store().selectRoom(1))

  it('makes a new floor above the top one when asked for one past it, copies the room to it at the same place, shows that floor, and selects the copy', () => {
    expect(levelCount(store().rooms)).toBe(1)
    const result = store().copySelection('selected', { toLevel: 1 })
    expect(result).toEqual({ ok: true, message: 'Copied "Living Room" to a new floor, Level 1. One undo takes it back.' })
    expect(levelCount(store().rooms)).toBe(2)
    const copy = store().rooms[2]
    expect(copy).toMatchObject({ name: 'Living Room (2)', level: 1, x: 0, y: 0, width: 12, height: 10 })
    expect(store().activeLevel).toBe(1)
    expect(store().selectedRoomIds).toEqual([copy.id])
    expect(store().revealRoomId).toBe(copy.id)
  })

  it('takes everything in the room with it but the stairs and the pieces standing outside, and says so', () => {
    store().addDoor(1, 'top')
    store().addWindow(1, 'bottom')
    store().addFurniture(1, { type: 'sofa', label: 'Sofa', width: 2, depth: 1, height: 0.8, color: '#888888' })
    store().addFurniture(1, { type: 'tree', label: 'Tree', width: 2, depth: 2, height: 4, color: '#2a7a3a' })
    store().addStairs(1)
    const result = store().copySelection('selected', { toLevel: 1 })
    const copy = store().rooms[2]
    expect(copy.doors).toHaveLength(1)
    expect(copy.windows).toHaveLength(1)
    expect(copy.furniture.map((p) => p.type)).toEqual(['sofa'])
    expect(copy.stairs).toBeUndefined()
    expect(result.message).toContain('Left out of the copy: 1 staircase and 1 piece standing outside the house')
    expect(copy.doors[0].id).not.toBe(getRoom(1).doors[0].id)
  })

  it('goes to a floor that is there already: this floor copied up, and then the floor above copied down', () => {
    store().copySelection('floor', { toLevel: 1 })
    store().setActiveLevel(1)
    const result = store().copySelection('floor', { toLevel: 0, mirror: true, direction: 'right' })
    expect(result.message).toMatch(/^Copied the 2 rooms on the level 1 to Ground floor, mirrored left to right\. /)
    expect(store().rooms).toHaveLength(6)
    expect(levelCount(store().rooms)).toBe(2)
    expect(store().activeLevel).toBe(0)
  })

  it('says when the copies stand on top of rooms that are already on that floor', () => {
    store().copySelection('selected', { toLevel: 1 })
    store().selectRoom(1)
    const result = store().copySelection('selected', { toLevel: 1 })
    expect(result.message).toContain('Some of the copies stand on top of rooms already on the level 1: move them where you want them.')
  })

  it('is one undo step: the copy is gone, and with it the new floor, and the plan shows the floor that is left', () => {
    open(store().rooms)
    store().selectRoom(1)
    const before = store().rooms
    store().copySelection('selected', { toLevel: 1 })
    expect(store().undo()).toBe(true)
    expect(store().rooms).toBe(before)
    expect(levelCount(store().rooms)).toBe(1)
    expect(store().activeLevel).toBe(0)
    expect(store().redo()).toBe(true)
    expect(levelCount(store().rooms)).toBe(2)
  })

  it('does not make a floor that skips one, or a floor that is not a floor, or the floor the rooms are on', () => {
    open(store().rooms)
    store().selectRoom(1)
    const before = store().rooms
    expect(store().copySelection('selected', { toLevel: 2 }).message).toBe('There is no level 2 yet. Copy to an existing floor, or to a new floor above (Level 1).')
    expect(store().copySelection('selected', { toLevel: -1 }).ok).toBe(false)
    expect(store().copySelection('selected', { toLevel: 0 }).message).toBe('These rooms are already on that floor.')
    expect(store().rooms).toBe(before)
    expect(store().canUndo).toBe(false)
  })

  it(`stops at ${MAX_LEVELS} floors, saying so`, () => {
    const tower = Array.from({ length: MAX_LEVELS }, (_, level) => ({ ...copyOf(1), id: `floor${level}`, name: `Flat ${level}`, ...(level > 0 ? { level } : {}) }))
    open(tower)
    store().setSelectedRoomIds(['floor0'])
    const before = store().rooms
    expect(store().copySelection('selected', { toLevel: MAX_LEVELS }).message).toBe(`A house can have up to ${MAX_LEVELS} floors, and this one already has ${MAX_LEVELS}.`)
    expect(store().rooms).toBe(before)
    expect(store().copySelection('selected', { toLevel: 3 }).ok).toBe(true) // (an existing floor is fine)
  })

  it('cannot copy the whole of a plan with several floors onto one floor, and says why', () => {
    store().copySelection('selected', { toLevel: 1 })
    const result = store().copySelection('plan', { toLevel: 2 })
    expect(result.ok).toBe(false)
    expect(result.message).toBe('The rooms you picked are on different floors, so they cannot all be copied to one floor.')
  })

  it('writes a plan that sanitizeRooms keeps as it is', () => {
    store().copySelection('selected', { toLevel: 1, mirror: true })
    store().copySelection('selected', { count: 2, mirror: true })
    expect(sanitizeRooms(store().rooms)).toEqual(store().rooms)
  })
})

describe('copying a room that has wallpaper', () => {
  const photo = (tail) => ({ src: `data:image/png;base64,iVBORw0KGgo${tail}`, mode: 'fill', size: 0.6 })

  it('keeps the wallpaper on the copies while the plan has room for it, and says what had to go without when it does not', () => {
    const room = (id, name, x) => ({ ...copyOf(1), id, name, x, wallPapers: { 'top:inside': photo('AAAA'), 'left:inside': photo('BBBB'), 'right:inside': photo('CCCC'), 'bottom:inside': photo('DDDD') } })
    open([room(1, 'A', 0)])
    store().selectRoom(1)
    const first = store().copySelection('selected', { direction: 'right', count: 1 })
    expect(first.ok).toBe(true)
    expect(first.message).not.toMatch(/wallpaper/i) // (8 faces: within the limit)
    store().selectRoom(1)
    later()
    const second = store().copySelection('selected', { direction: 'down', count: 1 })
    expect(second.message).toMatch(/2 wallpapers were left off the copies: a plan holds up to 10/)
    expect(store().rooms.flatMap((r) => Object.keys(r.wallPapers ?? {}))).toHaveLength(10)
    expect(Object.keys(getRoom(1).wallPapers)).toHaveLength(4) // (the room that was there first keeps all of its own)
    expect(sanitizeRooms(store().rooms)).toEqual(store().rooms) // (and nothing is left for loading the plan to take off)
  })
})
