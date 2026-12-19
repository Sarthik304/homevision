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
