// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteTarget } from './deleteSelection'
import { getDeletionTarget } from './selectionDeletion'

afterEach(() => vi.restoreAllMocks())

const rooms = [{ id: 1, name: 'Hall', walls: { top: true }, loadBearing: { top: true }, interiorWalls: [], furniture: [], columns: [{ id: 'c', x: 1, y: 1 }] }]
const state = (extra) => ({ rooms, selectedRoomId: 1, selectedRoomIds: [1], selectedInteriorWallId: null, selectedBoundaryWallKey: null, selectedFurnitureId: null, ...extra })

describe('deleting what is picked, with the structure marks', () => {
  it('removes a picked column when the answer is yes, and leaves it when it is no', () => {
    const store = { rooms, removeColumn: vi.fn(), removeRoom: vi.fn() }
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const target = getDeletionTarget(state({ selectedColumnId: 'c' }))
    expect(deleteTarget(store, target)).toBe(false)
    expect(store.removeColumn).not.toHaveBeenCalled()
    ask.mockReturnValue(true)
    expect(deleteTarget(store, target)).toBe(true)
    expect(store.removeColumn).toHaveBeenCalledWith(1, 'c')
    expect(store.removeRoom).not.toHaveBeenCalled()
  })

  it('asks about a room with a marked wall in the words that name the wall, and does not delete it on a no', () => {
    const store = { rooms, removeRoom: vi.fn() }
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    expect(deleteTarget(store, getDeletionTarget(state({})))).toBe(false)
    expect(ask).toHaveBeenCalledWith('"Hall" has a wall marked load-bearing (top wall). Delete the room anyway? This can\'t be undone.')
    expect(store.removeRoom).not.toHaveBeenCalled()
  })
})
