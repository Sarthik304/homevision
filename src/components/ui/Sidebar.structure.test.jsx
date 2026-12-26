// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import useColumnStore from '../../store/useColumnStore'
import { twoRoomState } from '../../test/fixtureRooms'

const initialState = useHouseStore.getState()
const store = () => useHouseStore.getState()
const getRoom = (id) => store().rooms.find((r) => r.id === id)

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ ...initialState, ...twoRoomState() }, true)
  store().loadRooms(store().rooms)
  store().selectRoom(1)
  useColumnStore.setState({ selectedColumnId: null })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the Structure control in the room editor', () => {
  it('has a Structure part with an Add a column button, open to begin with', () => {
    render(<Sidebar />)
    expect(screen.getByRole('button', { name: 'Structure' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: '+ Add a column' })).toBeInTheDocument()
  })

  it('adds a column to the room that is picked, and shows it picked', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add a column' }))
    expect(getRoom(1).columns).toHaveLength(1)
    expect(getRoom(2).columns).toBeUndefined()
    expect(screen.getByRole('button', { name: /Column 1, .* picked/ })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Column 1: distance from the left wall' })).toBeInTheDocument()
  })

  it('shows the columns of the other room when that one is picked', () => {
    store().addColumn(2)
    render(<Sidebar />)
    expect(screen.queryByRole('button', { name: /^Column 1/ })).not.toBeInTheDocument()
    act(() => store().selectRoom(2))
    expect(screen.getByRole('button', { name: /^Column 1/ })).toBeInTheDocument()
  })

  it('shows a column picked on the plan as the picked one', () => {
    const id = store().addColumn(1)
    render(<Sidebar />)
    expect(screen.queryByRole('group', { name: 'Column 1: usual sizes' })).not.toBeInTheDocument()
    act(() => useColumnStore.getState().selectColumn(id))
    expect(screen.getByRole('group', { name: 'Column 1: usual sizes' })).toBeInTheDocument()
  })
})

describe('marking the walls of the room', () => {
  it('has a tick for each wall of the room in its Walls part, and marking one marks it', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Top wall: Load-bearing — do not move' }))
    expect(getRoom(1).loadBearing).toEqual({ top: true })
    expect(screen.getByRole('checkbox', { name: 'Top wall: Load-bearing — do not move' })).toBeChecked()
  })

  it('marks the wall the two rooms share in both, and says so', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Right wall: Load-bearing — do not move' }))
    expect(getRoom(2).loadBearing).toEqual({ left: true })
    expect(screen.getByText(/Right wall: This wall is shared with Bedroom, so it is marked there too\./)).toBeInTheDocument()
  })

  it('has a tick on the card of a wall drawn inside the room', () => {
    act(() => store().addInteriorWall(1))
    render(<Sidebar />)
    const tick = screen.getByRole('checkbox', { name: 'Wall inside the room: Load-bearing — do not move' })
    fireEvent.click(tick)
    expect(getRoom(1).interiorWalls[0].loadBearing).toBe(true)
  })
})

describe('asking before a marked wall or room goes', () => {
  it('asks before a marked wall inside the room is deleted, and leaves it when the answer is no', () => {
    act(() => {
      store().addInteriorWall(1)
      store().setInteriorLoadBearing(1, getRoom(1).interiorWalls[0].id, true)
    })
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove interior wall' }))
    expect(ask).toHaveBeenCalledWith('This wall is marked load-bearing (the wall inside "Living Room"). Delete it anyway? Its doors, windows and pictures go with it.')
    expect(getRoom(1).interiorWalls).toHaveLength(1)
    ask.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Remove interior wall' }))
    expect(getRoom(1).interiorWalls).toHaveLength(0)
  })

  it('does not ask before a wall inside the room that is not marked is deleted, as before', () => {
    act(() => store().addInteriorWall(1))
    const ask = vi.spyOn(window, 'confirm')
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove interior wall' }))
    expect(ask).not.toHaveBeenCalled()
    expect(getRoom(1).interiorWalls).toHaveLength(0)
  })

  it('asks before a marked wall of the room is switched off', () => {
    act(() => store().setWallLoadBearing(1, 'top', true))
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: /^Top wall/ }))
    expect(ask).toHaveBeenCalledWith(expect.stringContaining('This wall is marked load-bearing (the top wall of "Living Room"). Remove it anyway?'))
    expect(getRoom(1).walls.top).toBe(true)
    ask.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: /^Top wall/ }))
    expect(getRoom(1).walls.top).toBe(false)
    expect(getRoom(1).loadBearing).toBeUndefined()
  })

  it('asks before a room with a marked wall is deleted, naming the wall, and goes when the answer is yes', () => {
    act(() => store().setWallLoadBearing(1, 'bottom', true))
    const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete room' }))
    expect(ask).toHaveBeenLastCalledWith('"Living Room" has a wall marked load-bearing (bottom wall). Delete the room anyway? This can\'t be undone.')
    expect(store().rooms).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Delete room' }))
    expect(store().rooms).toHaveLength(1)
  })

  it('asks the usual question about a room with nothing marked', () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete room' }))
    expect(ask).toHaveBeenCalledWith('Delete "Living Room"? This can\'t be undone.')
  })
})
