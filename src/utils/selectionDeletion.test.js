import { describe, expect, it } from 'vitest'
import { getDeletionTarget } from './selectionDeletion'

const rooms = [
  {
    id: 1,
    name: 'Bedroom',
    walls: { top: true, bottom: true, left: false, right: true },
    interiorWalls: [{ id: 'wall-a' }],
    furniture: [{ id: 'bed-1', label: 'Bed' }],
  },
  { id: 2, name: 'Kitchen', walls: { top: true, bottom: true, left: true, right: true }, interiorWalls: [], furniture: [] },
]

const nothingSelected = {
  rooms,
  selectedRoomId: null,
  selectedRoomIds: [],
  selectedInteriorWallId: null,
  selectedBoundaryWallKey: null,
  selectedFurnitureId: null,
}

const select = (overrides) => ({ ...nothingSelected, ...overrides })

describe('getDeletionTarget', () => {
  it('is null when nothing is selected', () => {
    expect(getDeletionTarget(nothingSelected)).toBeNull()
  })

  it('targets a selected piece of furniture, naming it in the prompt', () => {
    const target = getDeletionTarget(select({ selectedFurnitureId: 'bed-1' }))
    expect(target).toMatchObject({ kind: 'furniture', roomId: 1, furnitureId: 'bed-1' })
    expect(target.message).toContain('"Bed"')
  })

  it('targets a selected interior wall', () => {
    const target = getDeletionTarget(select({ selectedInteriorWallId: 'wall-a' }))
    expect(target).toMatchObject({ kind: 'interior-wall', roomId: 1, wallId: 'wall-a' })
    expect(target.message).toContain('"Bedroom"')
  })

  it("targets a room's own wall, naming which one", () => {
    const target = getDeletionTarget(select({ selectedRoomId: 1, selectedRoomIds: [1], selectedBoundaryWallKey: 'top' }))
    expect(target).toMatchObject({ kind: 'boundary-wall', roomId: 1, wallKey: 'top' })
    expect(target.message).toContain('top wall')
  })

  it('ignores a selected wall that is already switched off, and falls back to the room', () => {
    const target = getDeletionTarget(select({ selectedRoomId: 1, selectedRoomIds: [1], selectedBoundaryWallKey: 'left' }))
    expect(target).toMatchObject({ kind: 'rooms', roomIds: [1] })
  })

  it('targets a single selected room', () => {
    const target = getDeletionTarget(select({ selectedRoomId: 2, selectedRoomIds: [2] }))
    expect(target).toMatchObject({ kind: 'rooms', roomIds: [2] })
    expect(target.message).toContain('"Kitchen"')
  })

  it('targets every room in a multi-selection and says how many', () => {
    const target = getDeletionTarget(select({ selectedRoomId: null, selectedRoomIds: [1, 2] }))
    expect(target).toMatchObject({ kind: 'rooms', roomIds: [1, 2] })
    expect(target.message).toContain('2 rooms')
  })

  it('prefers the most specific selection when several are active', () => {
    // furniture selected inside a selected room: only the furniture is offered
    const furniture = getDeletionTarget(select({ selectedRoomId: 1, selectedRoomIds: [1], selectedFurnitureId: 'bed-1' }))
    expect(furniture.kind).toBe('furniture')

    // an interior wall beats the room around it
    const wall = getDeletionTarget(select({ selectedRoomId: 1, selectedRoomIds: [1], selectedInteriorWallId: 'wall-a' }))
    expect(wall.kind).toBe('interior-wall')
  })

  it('ignores a stale selection whose target no longer exists', () => {
    expect(getDeletionTarget(select({ selectedFurnitureId: 'gone' }))).toBeNull()
    expect(getDeletionTarget(select({ selectedInteriorWallId: 'gone' }))).toBeNull()
    expect(getDeletionTarget(select({ selectedRoomId: 99, selectedRoomIds: [99] }))).toBeNull()
  })
})

describe('getDeletionTarget with structure marks', () => {
  const marked = [
    {
      id: 1,
      name: 'Bedroom',
      walls: { top: true, bottom: true, left: false, right: true },
      loadBearing: { top: true },
      interiorWalls: [{ id: 'wall-a', loadBearing: true }, { id: 'wall-b' }],
      columns: [{ id: 'col-1', x: 1, y: 1 }],
      furniture: [],
    },
    { id: 2, name: 'Kitchen', walls: { top: true, bottom: true, left: true, right: true }, interiorWalls: [], furniture: [] },
  ]
  const pick = (overrides) => ({ ...nothingSelected, rooms: marked, ...overrides })

  it('names a marked inside wall when asking to delete it, and asks the usual way about one that is not marked', () => {
    const target = getDeletionTarget(pick({ selectedInteriorWallId: 'wall-a' }))
    expect(target.message).toBe('This wall is marked load-bearing (wall 1 inside "Bedroom"). Delete it anyway? Its doors, windows and pictures go with it.')
    expect(getDeletionTarget(pick({ selectedInteriorWallId: 'wall-b' })).message).toBe('Delete this interior wall from "Bedroom"? Its doors, windows and pictures go with it.')
  })

  it('names a marked wall of the room when asking to remove it', () => {
    const target = getDeletionTarget(pick({ selectedRoomId: 1, selectedRoomIds: [1], selectedBoundaryWallKey: 'top' }))
    expect(target.message).toBe('This wall is marked load-bearing (the top wall of "Bedroom"). Remove it anyway? Its doors and windows go with it.')
    expect(getDeletionTarget(pick({ selectedRoomId: 1, selectedRoomIds: [1], selectedBoundaryWallKey: 'right' })).message).toBe('Remove the right wall of "Bedroom"? Its doors and windows go with it.')
  })

  it('says a room has marked walls when asking to delete it, one room or several', () => {
    expect(getDeletionTarget(pick({ selectedRoomId: 1, selectedRoomIds: [1] })).message).toBe('"Bedroom" has 2 walls marked load-bearing (top wall, wall inside the room (1)). Delete the room anyway? This can\'t be undone.')
    expect(getDeletionTarget(pick({ selectedRoomId: 2, selectedRoomIds: [2] })).message).toBe('Delete "Kitchen"? This can\'t be undone.')
    expect(getDeletionTarget(pick({ selectedRoomIds: [1, 2] })).message).toMatch(/^"Bedroom" has walls marked load-bearing .*Delete these 2 rooms anyway\?/)
  })

  it('targets a picked column first, because the room stays picked with it', () => {
    const target = getDeletionTarget(pick({ selectedRoomId: 1, selectedRoomIds: [1], selectedColumnId: 'col-1' }))
    expect(target).toMatchObject({ kind: 'column', roomId: 1, columnId: 'col-1' })
    expect(target.message).toBe('Delete this column from "Bedroom"? This can\'t be undone.')
    expect(getDeletionTarget(pick({ selectedRoomId: 1, selectedRoomIds: [1], selectedColumnId: 'gone' })).kind).toBe('rooms') // (a column that is no longer there is ignored)
  })
})
