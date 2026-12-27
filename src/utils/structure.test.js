import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_COLUMN_SIZE,
  MAX_COLUMNS,
  cleanColumnSize,
  cleanColumns,
  cleanLoadBearing,
  columnSize,
  columnText,
  confirmMove,
  copyOfColumn,
  deleteRoomsQuestion,
  freeColumnSpot,
  holdColumn,
  holdColumns,
  insideRoom,
  isBoundaryLoadBearing,
  markedWalls,
  moveQuestion,
  newColumn,
  patchedColumn,
  sizeText,
  structuralNotes,
  structureCounts,
  withBoundaryLoadBearing,
  withInteriorMark,
  withoutMark,
} from './structure'
import { twoRoomState } from '../test/fixtureRooms'

const rooms = () => twoRoomState().rooms
const room = (fields = {}) => ({ ...rooms()[0], ...fields })

describe('column sizes', () => {
  it('keeps a size to the centimetre between the smallest and the biggest, and has none for anything else', () => {
    expect(cleanColumnSize(0.234)).toBe(0.23)
    expect(cleanColumnSize(0.01)).toBe(0.1)
    expect(cleanColumnSize(50)).toBe(1.5)
    expect(cleanColumnSize('big')).toBeNull()
    expect(cleanColumnSize(NaN)).toBeNull()
  })

  it('is the usual 30 cm unless the column says otherwise', () => {
    expect(columnSize({})).toBe(DEFAULT_COLUMN_SIZE)
    expect(columnSize({ size: 0.45 })).toBe(0.45)
    expect(columnSize({ size: 'x' })).toBe(DEFAULT_COLUMN_SIZE)
  })

  it('writes a size in the plan unit: centimetres for metres, whole and half inches otherwise', () => {
    expect(sizeText(0.3, 'm')).toBe('30 cm')
    expect(sizeText(0.3048, 'ft')).toBe('12 in')
    expect(sizeText(0.23, 'ft')).toBe('9 in')
  })
})

describe('cleaning the columns of a room read from a file or a link', () => {
  const frame = { width: 6, height: 4 }

  it('keeps real columns inside the room and writes nothing for the usual size or a square one', () => {
    const [column] = cleanColumns([{ id: 'c1', x: 2, y: 1, size: 0.3, round: false, junk: 1 }], frame)
    expect(column).toEqual({ id: 'c1', x: 2, y: 1 })
  })

  it('keeps a size that is not the usual one, and round only when it is true', () => {
    const [column] = cleanColumns([{ id: 'c1', x: 2, y: 1, size: 0.45, round: true }], frame)
    expect(column).toEqual({ id: 'c1', x: 2, y: 1, size: 0.45, round: true })
    expect(cleanColumns([{ id: 'c2', x: 2, y: 1, round: 'yes' }], frame)[0].round).toBeUndefined()
  })

  it('puts a column that is outside the room, or has no place, back inside', () => {
    const [far, none] = cleanColumns([{ id: 'a', x: 99, y: -5 }, { id: 'b' }], frame)
    expect(far).toMatchObject({ x: 6 - 0.15, y: 0.15 })
    expect(none).toMatchObject({ x: 3, y: 2 })
  })

  it('drops what is not a column, caps how many there can be, and gives a repeated id a new one', () => {
    expect(cleanColumns('nope', frame)).toBeUndefined()
    expect(cleanColumns([], frame)).toBeUndefined()
    expect(cleanColumns([7, null, 'x'], frame)).toBeUndefined()
    const many = cleanColumns(Array.from({ length: MAX_COLUMNS + 10 }, (_, i) => ({ id: `c${i}`, x: 1, y: 1 })), frame)
    expect(many).toHaveLength(MAX_COLUMNS)
    const [first, second] = cleanColumns([{ id: 'same', x: 1, y: 1 }, { id: 'same', x: 2, y: 2 }], frame)
    expect(first.id).toBe('same')
    expect(second.id).not.toBe('same')
  })

  it('puts a column too big for the room in its middle', () => {
    const [column] = cleanColumns([{ id: 'c', x: 0, y: 0, size: 1.5 }], { width: 1, height: 1 })
    expect(column).toMatchObject({ x: 0.5, y: 0.5 })
  })
})

describe('keeping columns inside a room that is made smaller', () => {
  it('slides a column in from the wall that moved, and leaves the list as it was when none had to move', () => {
    const r = room({ width: 3, height: 3, columns: [{ id: 'c', x: 5, y: 1 }] })
    expect(holdColumn(r, r.columns[0])).toMatchObject({ x: 2.85, y: 1 })
    expect(holdColumns(r)).toEqual([{ id: 'c', x: 2.85, y: 1 }])
    const fine = room({ columns: [{ id: 'c', x: 1, y: 1 }] })
    expect(holdColumns(fine)).toBe(fine.columns)
  })
})

describe('where a new column goes', () => {
  it('is in the middle of an empty room', () => {
    expect(freeColumnSpot(room())).toEqual({ x: 6, y: 5 })
  })

  it('keeps clear of furniture, other columns and walls drawn inside the room', () => {
    const furnished = room({ furniture: [{ id: 'f', x: 5, y: 4, width: 2, depth: 2, rotation: 0 }], columns: [{ id: 'c', x: 6, y: 3 }] })
    const spot = freeColumnSpot(furnished)
    expect(Math.abs(spot.x - 6) > 1.1 || Math.abs(spot.y - 5) > 1.1).toBe(true)
    const walled = room({ interiorWalls: [{ id: 'w', x1: 0, y1: 5, x2: 12, y2: 5, thickness: 0.2 }] })
    const away = freeColumnSpot(walled)
    expect(Math.abs(away.y - 5)).toBeGreaterThan(0.3)
  })

  it('stays inside an L-shaped room, out of its cut-out corner', () => {
    const l = room({ shape: 'L', width: 8, height: 8, notchWidth: 6, notchHeight: 6 })
    expect(insideRoom(l, 7, 1)).toBe(false) // (the notch is the top right)
    expect(insideRoom(l, 1, 1)).toBe(true)
    const spot = freeColumnSpot(l)
    expect(insideRoom(l, spot.x, spot.y)).toBe(true)
  })

  it('makes a column with an id, a spot and no size when it is the usual one', () => {
    expect(newColumn(room(), 0.3, 'c1')).toEqual({ id: 'c1', x: 6, y: 5 })
    expect(newColumn(room(), 0.45, 'c2')).toEqual({ id: 'c2', x: 6, y: 5, size: 0.45 })
  })

  it('copies a column a little way along, inside the room, with its own id', () => {
    const r = room({ columns: [{ id: 'c', x: 11.9, y: 9.9, size: 0.45, round: true }] })
    const copy = copyOfColumn(r, r.columns[0], 'copy')
    expect(copy).toMatchObject({ id: 'copy', size: 0.45, round: true })
    expect(copy.x).toBeLessThanOrEqual(12 - 0.225)
    expect(copy.y).toBeLessThanOrEqual(10 - 0.225)
  })
})

describe('changing a column', () => {
  const r = room({ columns: [{ id: 'c', x: 2, y: 2 }] })

  it('does not write down the usual size, and writes a different one', () => {
    expect(patchedColumn(r, r.columns[0], { size: 0.3 })).toEqual({ id: 'c', x: 2, y: 2 })
    expect(patchedColumn(r, r.columns[0], { size: 0.45 })).toEqual({ id: 'c', x: 2, y: 2, size: 0.45 })
  })

  it('makes it round, and square again', () => {
    const round = patchedColumn(r, r.columns[0], { round: true })
    expect(round.round).toBe(true)
    expect(patchedColumn(r, round, { round: false }).round).toBeUndefined()
  })

  it('keeps it inside the room when it is typed outside', () => {
    expect(patchedColumn(r, r.columns[0], { x: 99, y: -3 })).toMatchObject({ x: 11.85, y: 0.15 })
  })
})

describe('the walls marked load-bearing', () => {
  it('keeps only true marks for the walls the room has', () => {
    expect(cleanLoadBearing({ top: true, left: false, notchV: true, junk: true, right: 'yes' }, ['top', 'bottom', 'left', 'right'])).toEqual({ top: true })
    expect(cleanLoadBearing({ top: false }, ['top'])).toBeUndefined()
    expect(cleanLoadBearing('top', ['top'])).toBeUndefined()
    expect(cleanLoadBearing([true], ['top'])).toBeUndefined()
  })

  it('marks one wall and takes it off again, leaving no field when none is marked', () => {
    const marked = withBoundaryLoadBearing(rooms(), 1, 'top', true).rooms
    expect(marked[0].loadBearing).toEqual({ top: true })
    expect(isBoundaryLoadBearing(marked[0], 'top')).toBe(true)
    expect(marked[1].loadBearing).toBeUndefined()
    const cleared = withBoundaryLoadBearing(marked, 1, 'top', false).rooms
    expect(cleared[0]).not.toHaveProperty('loadBearing')
  })

  it('marks a wall two rooms share in both, and says which room it also marked', () => {
    const { rooms: marked, partners } = withBoundaryLoadBearing(rooms(), 1, 'right', true)
    expect(marked[1].loadBearing).toEqual({ left: true })
    expect(partners.map((p) => p.name)).toEqual(['Bedroom'])
    expect(withBoundaryLoadBearing(marked, 2, 'left', false).rooms[0]).not.toHaveProperty('loadBearing')
  })

  it('leaves the rooms as they are for a room that is not there', () => {
    const list = rooms()
    expect(withBoundaryLoadBearing(list, 99, 'top', true).rooms).toBe(list)
  })

  it('takes the mark off a wall that is removed', () => {
    const marked = room({ loadBearing: { top: true, left: true } })
    expect(withoutMark(marked, 'top').loadBearing).toEqual({ left: true })
    expect(withoutMark(room(), 'top')).toBeDefined()
  })

  it('marks a wall drawn inside a room with a plain true, and has no field for one that is not marked', () => {
    expect(withInteriorMark({ id: 'w' }, true)).toEqual({ id: 'w', loadBearing: true })
    expect(withInteriorMark({ id: 'w', loadBearing: true }, false)).toEqual({ id: 'w' })
  })

  it('lists the marked walls that are still there, the room walls first', () => {
    const r = room({ walls: { top: true, bottom: false, left: true, right: true }, loadBearing: { top: true, bottom: true }, interiorWalls: [{ id: 'a' }, { id: 'b', loadBearing: true }] })
    expect(markedWalls(r).map((w) => w.name)).toEqual(['Top wall', 'Wall inside the room (2)'])
    expect(markedWalls(room({ interiorWalls: [{ id: 'a', loadBearing: true }] }))[0].name).toBe('Wall inside the room')
  })
})

describe('asking before a marked wall is moved or deleted', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('names the wall and the room', () => {
    expect(moveQuestion(room(), { kind: 'boundary', key: 'top' })).toBe('This wall is marked load-bearing (the top wall of "Living Room"). Move it anyway?')
    const r = room({ interiorWalls: [{ id: 'a' }, { id: 'b' }] })
    expect(moveQuestion(r, { kind: 'interior', wall: r.interiorWalls[1] })).toBe('This wall is marked load-bearing (wall 2 inside "Living Room"). Move it anyway?')
    const one = room({ interiorWalls: [{ id: 'a' }] })
    expect(moveQuestion(one, { kind: 'interior', wall: one.interiorWalls[0] })).toContain('the wall inside "Living Room"')
  })

  it('does not ask about a wall that is not marked, and asks about one that is: the answer decides', () => {
    const ask = vi.fn(() => false)
    vi.stubGlobal('window', { confirm: ask })
    expect(confirmMove(room(), { kind: 'boundary', key: 'top' })).toBe(true)
    expect(ask).not.toHaveBeenCalled()
    const marked = room({ loadBearing: { top: true } })
    expect(confirmMove(marked, { kind: 'boundary', key: 'top' })).toBe(false)
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('marked load-bearing'))
    ask.mockReturnValue(true)
    expect(confirmMove(marked, { kind: 'boundary', key: 'top' })).toBe(true)
  })

  it('asks about deleting a room that has marked walls, and not about one that has none', () => {
    expect(deleteRoomsQuestion([room()])).toBe('')
    const marked = room({ loadBearing: { top: true, left: true } })
    expect(deleteRoomsQuestion([marked])).toBe('"Living Room" has 2 walls marked load-bearing (top wall, left wall). Delete the room anyway? This can\'t be undone.')
    expect(deleteRoomsQuestion([room({ loadBearing: { top: true } })])).toContain('has a wall marked load-bearing (top wall)')
  })

  it('counts the rooms with marked walls when several are deleted', () => {
    const question = deleteRoomsQuestion([room({ loadBearing: { top: true } }), rooms()[1]])
    expect(question).toContain('"Living Room"')
    expect(question).toContain('Delete these 2 rooms anyway?')
  })
})

describe('the structural notes for the architect', () => {
  const house = () => {
    const [a, b] = rooms()
    return [
      { ...a, columns: [{ id: 'c1', x: 1.2, y: 2 }, { id: 'c2', x: 4, y: 4, size: 0.45, round: true }], loadBearing: { top: true }, interiorWalls: [{ id: 'w', x1: 0, y1: 1, x2: 3, y2: 1, loadBearing: true }] },
      b,
    ]
  }

  it('writes each column with its size, shape and place, and each marked wall, only for the rooms that have any', () => {
    const notes = structuralNotes(house(), 'm')
    expect(notes).toHaveLength(1)
    expect(notes[0].room.name).toBe('Living Room')
    expect(notes[0].columns.map((c) => c.text)).toEqual([
      '30 cm square column, 1.2m from the left wall and 2.0m from the top wall',
      '45 cm round column, 4.0m from the left wall and 4.0m from the top wall',
    ])
    expect(notes[0].walls.map((w) => w.text)).toEqual(['Top wall: marked load-bearing, do not move', 'Wall inside the room, 3.0m long: marked load-bearing, do not move'])
  })

  it('writes the place in the unit the plan is shown in', () => {
    expect(columnText({ id: 'c', x: 0.3048, y: 0.6096, size: 0.3048 }, 'ft')).toBe('12 in square column, 1.00ft from the left wall and 2.00ft from the top wall')
  })

  it('names the floor only in a house with more than one', () => {
    const upstairs = { ...rooms()[1], id: 3, name: 'Loft', level: 1, columns: [{ id: 'c3', x: 1, y: 1 }] }
    const notes = structuralNotes([...house(), upstairs], 'm')
    expect(notes.map((n) => n.floor)).toEqual(['Ground floor, ', 'Level 1, '])
    expect(structuralNotes(house(), 'm')[0].floor).toBe('')
  })

  it('counts the columns and the marked walls, and says nothing for a plan with none', () => {
    expect(structureCounts(house())).toEqual({ columns: 2, beams: 0, walls: 2 })
    expect(structuralNotes(rooms(), 'm')).toEqual([])
    expect(structureCounts(rooms())).toEqual({ columns: 0, beams: 0, walls: 0 })
  })
})
