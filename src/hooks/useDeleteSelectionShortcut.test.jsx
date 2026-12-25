// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import useDeleteSelectionShortcut from './useDeleteSelectionShortcut'
import useHouseStore from '../store/useHouseStore'
import useToastStore from '../store/useToastStore'
import { twoRoomState } from '../test/fixtureRooms'

const initialState = useHouseStore.getState()

function Harness({ children }) {
  useDeleteSelectionShortcut()
  return children ?? null
}

const getRoom = (id) => useHouseStore.getState().rooms.find((r) => r.id === id)

let confirmSpy

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
})

// spyOn on an already-spied method hands back the same spy with its old calls, so undo it every test
afterEach(() => {
  confirmSpy.mockRestore()
})

describe('Backspace-to-delete', () => {
  it('asks, then deletes the selected room', () => {
    render(<Harness />)
    useHouseStore.getState().selectRoom(2)

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(confirmSpy.mock.calls[0][0]).toContain('"Bedroom"')
    expect(getRoom(2)).toBeUndefined()
    expect(getRoom(1)).toBeDefined()
  })

  it('does not delete a locked room, and says why instead of asking', () => {
    render(<Harness />)
    useHouseStore.getState().setRoomLocked(2, true)
    useHouseStore.getState().selectRoom(2)
    useToastStore.getState().clear()

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(2)).toBeDefined()
    expect(useToastStore.getState().toast.message).toBe('“Bedroom” is locked — unlock it to delete it.')
  })

  it('does not delete a group with a locked room in it', () => {
    render(<Harness />)
    useHouseStore.getState().setRoomLocked(1, true)
    useHouseStore.getState().setSelectedRoomIds([1, 2])

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(1)).toBeDefined()
    expect(getRoom(2)).toBeDefined()
  })

  it('keeps everything when the confirmation is declined', () => {
    confirmSpy.mockReturnValue(false)
    render(<Harness />)
    useHouseStore.getState().selectRoom(2)

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(getRoom(2)).toBeDefined()
    expect(useHouseStore.getState().selectedRoomId).toBe(2)
  })

  it('also works with the Delete key', () => {
    render(<Harness />)
    useHouseStore.getState().selectRoom(2)
    fireEvent.keyDown(window, { key: 'Delete' })
    expect(getRoom(2)).toBeUndefined()
  })

  it('does nothing (and does not prompt) when nothing is selected', () => {
    render(<Harness />)
    fireEvent.keyDown(window, { key: 'Backspace' })
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms).toHaveLength(2)
  })

  it('deletes a selected piece of furniture but leaves its room', () => {
    render(<Harness />)
    const store = useHouseStore.getState()
    store.addFurniture(1, { type: 'bed', label: 'Bed', width: 1.6, depth: 2, height: 0.6, color: '#8ecae6' })
    const furnitureId = getRoom(1).furniture[0].id
    store.selectRoom(1)
    store.selectFurniture(furnitureId)

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy.mock.calls[0][0]).toContain('"Bed"')
    expect(getRoom(1).furniture).toHaveLength(0)
    expect(getRoom(1)).toBeDefined()
  })

  it('deletes a selected interior wall', () => {
    render(<Harness />)
    const store = useHouseStore.getState()
    store.addInteriorWall(1)
    const wallId = getRoom(1).interiorWalls[0].id
    store.selectRoom(1)
    store.selectInteriorWall(wallId)

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(getRoom(1).interiorWalls).toHaveLength(0)
    expect(useHouseStore.getState().selectedInteriorWallId).toBeNull()
  })

  it("switches off a selected room wall, taking its doors with it", () => {
    render(<Harness />)
    const store = useHouseStore.getState()
    store.addDoor(1, 'top')
    store.selectRoom(1)
    store.selectBoundaryWall('top')

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(getRoom(1).walls.top).toBe(false)
    expect(getRoom(1).doors).toHaveLength(0)
    expect(getRoom(1)).toBeDefined()
  })

  it('deletes every room in a multi-selection after one prompt', () => {
    render(<Harness />)
    useHouseStore.getState().setSelectedRoomIds([1, 2])

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(useHouseStore.getState().rooms).toHaveLength(0)
  })

  it('leaves Backspace alone while typing in a field', () => {
    const { container } = render(
      <Harness>
        <input aria-label="name" />
      </Harness>
    )
    useHouseStore.getState().selectRoom(2)

    fireEvent.keyDown(container.querySelector('input'), { key: 'Backspace' })

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(2)).toBeDefined()
  })

  it('stands down while a dialog is open', () => {
    render(
      <Harness>
        <div data-modal="true" />
      </Harness>
    )
    useHouseStore.getState().selectRoom(2)

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(2)).toBeDefined()
  })

  it('ignores a held-down key and modified Backspace', () => {
    render(<Harness />)
    useHouseStore.getState().selectRoom(2)

    fireEvent.keyDown(window, { key: 'Backspace', repeat: true })
    fireEvent.keyDown(window, { key: 'Backspace', metaKey: true })
    fireEvent.keyDown(window, { key: 'Backspace', ctrlKey: true })

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(2)).toBeDefined()
  })

  it('stops listening once unmounted', () => {
    const { unmount } = render(<Harness />)
    useHouseStore.getState().selectRoom(2)
    unmount()

    fireEvent.keyDown(window, { key: 'Backspace' })

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(getRoom(2)).toBeDefined()
  })
})
