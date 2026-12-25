// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import useEditShortcuts from './useEditShortcuts'
import useHouseStore from '../store/useHouseStore'
import { twoRoomState } from '../test/fixtureRooms'

const initialState = useHouseStore.getState()

function Harness({ children }) {
  useEditShortcuts()
  return children ?? null
}

const store = () => useHouseStore.getState()

beforeEach(() => {
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms)
})

describe('undo / redo / duplicate shortcuts', () => {
  it('Ctrl+Z undoes and Ctrl+Shift+Z redoes', () => {
    render(<Harness />)
    store().updateRoom(1, { name: 'Edited' })

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(store().rooms[0].name).toBe('Living Room')

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true })
    expect(store().rooms[0].name).toBe('Edited')
  })

  it('Cmd+Z works the same on a Mac, and Ctrl+Y redoes', () => {
    render(<Harness />)
    store().updateRoom(1, { name: 'Edited' })

    fireEvent.keyDown(window, { key: 'z', metaKey: true })
    expect(store().rooms[0].name).toBe('Living Room')
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true })
    expect(store().rooms[0].name).toBe('Edited')
  })

  it('Ctrl+D duplicates the selected room', () => {
    render(<Harness />)
    store().selectRoom(2)

    fireEvent.keyDown(window, { key: 'd', ctrlKey: true })

    expect(store().rooms).toHaveLength(3)
    expect(store().rooms[2].name).toBe('Bedroom copy')
  })

  it('Ctrl+D duplicates a selected piece of furniture instead of its room, and the room again once the piece is let go', () => {
    render(<Harness />)
    store().addFurniture(2, { type: 'bed', label: 'Bed', width: 1.6, depth: 2, height: 0.5, color: '#99c' })
    const bed = store().rooms.find((r) => r.id === 2).furniture[0]
    store().selectRoom(2)
    store().selectFurniture(bed.id)

    fireEvent.keyDown(window, { key: 'd', ctrlKey: true })
    expect(store().rooms).toHaveLength(2)
    expect(store().rooms.find((r) => r.id === 2).furniture).toHaveLength(2)

    store().selectRoom(2) // (selecting the room again lets go of the piece)
    fireEvent.keyDown(window, { key: 'd', ctrlKey: true })
    expect(store().rooms).toHaveLength(3)
  })

  it('Ctrl+D with nothing selected does nothing', () => {
    render(<Harness />)
    fireEvent.keyDown(window, { key: 'd', ctrlKey: true })
    expect(store().rooms).toHaveLength(2)
  })

  it('ignores plain Z, and leaves typing in a field to the browser', () => {
    const { container } = render(
      <Harness>
        <input aria-label="name" />
      </Harness>
    )
    store().updateRoom(1, { name: 'Edited' })

    fireEvent.keyDown(window, { key: 'z' })
    fireEvent.keyDown(container.querySelector('input'), { key: 'z', ctrlKey: true })

    expect(store().rooms[0].name).toBe('Edited')
  })

  it('stands down while a dialog is open', () => {
    render(
      <Harness>
        <div data-modal="true" />
      </Harness>
    )
    store().updateRoom(1, { name: 'Edited' })

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })

    expect(store().rooms[0].name).toBe('Edited')
  })
})
