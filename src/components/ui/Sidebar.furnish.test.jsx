// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'

const initialState = useHouseStore.getState()

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  useHouseStore.getState().selectRoom(1)
})
afterEach(cleanup)

describe('furnishing a room from the side panel', () => {
  it('puts Auto-furnish, Add a set and the suggestions in the Furniture part, ahead of the furniture list', () => {
    render(<Sidebar />)
    const auto = screen.getByRole('button', { name: 'Auto-furnish this room' })
    const search = screen.getByRole('searchbox', { name: 'Search furniture' })
    expect(screen.getByRole('button', { name: '+ Add a set' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Suggestions for this room' })).toBeInTheDocument()
    expect(auto.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('goes away with the Furniture part when it is folded, and follows the room that is selected', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Furniture' }))
    expect(screen.queryByRole('button', { name: 'Auto-furnish this room' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Suggestions for this room' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Furniture' }))
    act(() => useHouseStore.getState().setRoomLocked(1, true))
    expect(screen.getByText('This room is locked, so it is left as it is. Unlock it to furnish it.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Auto-furnish this room' })).toBeNull()
  })

  it('furnishes the selected room in one Undo, from the panel', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Auto-furnish this room' }))
    fireEvent.click(screen.getByRole('button', { name: /^Add \d+ pieces$/ }))
    const added = useHouseStore.getState().rooms.find((r) => r.id === 1).furniture
    expect(added.length).toBeGreaterThan(2)
    expect(useHouseStore.getState().rooms.find((r) => r.id === 2).furniture).toEqual([])
    useHouseStore.getState().undo()
    expect(useHouseStore.getState().rooms.find((r) => r.id === 1).furniture).toEqual([])
  })
})
