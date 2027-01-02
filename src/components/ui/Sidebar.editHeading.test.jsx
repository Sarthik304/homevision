// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import { twoRoomState } from '../../test/fixtureRooms'
import { openAllSections } from '../../test/openSections'

const initialState = useHouseStore.getState()

beforeEach(() => {
  localStorage.clear()
  openAllSections()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
})

describe("the room's heading in the side panel", () => {
  it('names the room, stays at the top of the panel while its settings scroll, and puts the room down with Done', () => {
    useHouseStore.getState().selectRoom(1)
    render(<Sidebar />)
    const heading = screen.getByText(/^Edit: /)
    expect(heading.parentElement.style.position).toBe('sticky')
    expect(heading.parentElement.style.top).toBe('-20px') // (past the panel's own 20px of padding, so it sits flush at the top)

    fireEvent.click(screen.getByRole('button', { name: 'Done editing this room' }))
    expect(useHouseStore.getState().selectedRoomId).toBeNull()
    expect(screen.queryByText(/^Edit: /)).not.toBeInTheDocument()
    expect(screen.getByText('Click a room to edit it')).toBeInTheDocument()
  })

  it('scrolls the panel down to the room when one is picked from the list, however far down its settings are', () => {
    const scrollTo = vi.fn()
    Element.prototype.scrollTo = scrollTo
    try {
      render(<Sidebar />)
      expect(scrollTo).not.toHaveBeenCalled() // (nothing picked yet: the list is where it should be)
      act(() => useHouseStore.getState().selectRoom(1)) // (from the list, the plan or 3D: all are this)
      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(scrollTo.mock.calls[0][0]).toMatchObject({ top: expect.any(Number) })
      act(() => useHouseStore.getState().selectRoom(null))
      expect(scrollTo).toHaveBeenCalledTimes(1) // (putting the room down does not scroll)
    } finally {
      delete Element.prototype.scrollTo
    }
  })
})
