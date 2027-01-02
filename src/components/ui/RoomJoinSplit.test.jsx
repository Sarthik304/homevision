// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import Sidebar from './Sidebar'
import useHouseStore from '../../store/useHouseStore'
import useToastStore from '../../store/useToastStore'
import { resetTwoRoomHouse } from '../../test/houseHarness'
import { openAllSections } from '../../test/openSections'

const store = () => useHouseStore.getState()
const toast = () => useToastStore.getState().toast?.message

beforeEach(() => {
  openAllSections()
  resetTwoRoomHouse()
  useToastStore.getState().clear()
})

describe('joining a neighbour', () => {
  beforeEach(() => store().selectRoom(1))

  it('names the rooms next to the selected one, shows what they would make, and joins them with a message', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a neighbour' }))
    // one neighbour: it is already picked
    expect(screen.getByRole('combobox', { name: /Join Living Room with/ })).toHaveValue('2')
    expect(screen.getByText('Makes one 22 × 10 m room.', { exact: false })).toBeInTheDocument()
    expect(screen.getByText(/The wall between them, and its doors, windows and pictures, will go/)).toBeInTheDocument()
    expect(screen.getByLabelText('Name of the joined room')).toHaveValue('Living Room and Bedroom')

    fireEvent.change(screen.getByLabelText('Name of the joined room'), { target: { value: 'Open living' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join into one room' }))

    expect(store().rooms).toHaveLength(1)
    expect(store().rooms[0]).toMatchObject({ id: 1, name: 'Open living', width: 22 })
    expect(toast()).toBe('Joined "Living Room" and "Bedroom" into one room.')
    expect(screen.getByText('Edit: Open living')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join into one room' })).not.toBeInTheDocument() // (the panel folds away)
  })

  it('can keep the other room\'s colours and floor instead', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a neighbour' }))
    expect(screen.getByText(/It keeps the colours and floor of Living Room/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: "Keep Bedroom's instead" }))
    expect(screen.getByText(/It keeps the colours and floor of Bedroom/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Join into one room' }))
    expect(store().rooms[0]).toMatchObject({ id: 2, wallColor: '#e8f0fe' })
  })

  it('says why in plain words when the neighbour cannot be joined, and the button is off', () => {
    store().updateRoom(2, { height: 6 }) // an L whose missing corner would be at the bottom right
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a neighbour' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/missing corner at the bottom right/)
    expect(screen.getByRole('button', { name: 'Join into one room' })).toBeDisabled()
  })

  it('says a locked room has to be unlocked first', () => {
    store().setRoomLocked(2, true)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a neighbour' }))
    expect(screen.getByRole('alert')).toHaveTextContent('"Bedroom" is locked. Unlock it first, then join the rooms.')
    expect(screen.getByRole('button', { name: 'Join into one room' })).toBeDisabled()
  })

  it('says so when no room touches it', () => {
    store().updateRoom(2, { x: 40 })
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a neighbour' }))
    expect(screen.getByText(/No other room on this floor touches this one/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join into one room' })).not.toBeInTheDocument()
  })

  it('offers a choice when several rooms touch it', () => {
    store().addRoomOfKind('kitchen')
    const kitchen = store().rooms[2]
    store().updateRoom(kitchen.id, { x: 0, y: 10, width: 12, height: 3 })
    store().selectRoom(1)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Join a neighbour' }))
    const choice = screen.getByRole('combobox', { name: /Join Living Room with/ })
    expect(choice).toHaveValue('')
    expect(within(choice).getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose a room…', 'Bedroom', 'Kitchen'])
    expect(screen.getByRole('button', { name: 'Join into one room' })).toBeDisabled()
    fireEvent.change(choice, { target: { value: String(kitchen.id) } })
    expect(screen.getByRole('button', { name: 'Join into one room' })).toBeEnabled()
  })
})

describe('two rooms selected on the plan', () => {
  it('offers to join them', () => {
    store().setSelectedRoomIds([1, 2])
    render(<Sidebar />)
    expect(screen.getByText('Living Room and Bedroom are selected')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Join into one room' }))
    expect(store().rooms).toHaveLength(1)
    expect(toast()).toMatch(/^Joined/)
  })

  it('is not there for one room, or three', () => {
    store().setSelectedRoomIds([1])
    const { unmount } = render(<Sidebar />)
    expect(screen.queryByRole('button', { name: 'Join into one room' })).not.toBeInTheDocument()
    unmount()
    store().addRoomOfKind('kitchen')
    store().setSelectedRoomIds(store().rooms.map((r) => r.id))
    render(<Sidebar />)
    expect(screen.queryByRole('button', { name: 'Join into one room' })).not.toBeInTheDocument()
  })

  it('says why two rooms that only touch at a corner cannot be joined', () => {
    store().updateRoom(2, { y: 10 })
    store().setSelectedRoomIds([1, 2])
    render(<Sidebar />)
    expect(screen.getByRole('alert')).toHaveTextContent(/only touch at a corner/)
    expect(screen.getByRole('button', { name: 'Join into one room' })).toBeDisabled()
  })
})

describe('splitting a room', () => {
  beforeEach(() => store().selectRoom(1))

  it('splits it down the middle by default, the long way, and names the new room', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Split in two' }))
    expect(screen.getByRole('button', { name: 'Down' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Distance of the new wall')).toHaveValue(6)
    expect(screen.getByText(/Left: 6 × 10 m · Right: 6 × 10 m/)).toBeInTheDocument()
    expect(screen.getByLabelText('Name of the right room')).toHaveValue('Living Room (2)')

    fireEvent.click(screen.getByRole('button', { name: 'Split into two rooms' }))
    expect(store().rooms.map((r) => [r.name, r.width])).toEqual([['Living Room', 6], ['Living Room (2)', 6], ['Bedroom', 10]])
    expect(toast()).toBe('Split "Living Room" into "Living Room" and "Living Room (2)".')
    expect(screen.queryByRole('button', { name: 'Split into two rooms' })).not.toBeInTheDocument()
  })

  it('moves the wall with the typed distance and the slider, across as well as down', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Split in two' }))
    fireEvent.change(screen.getByLabelText('Distance of the new wall'), { target: { value: '4' } })
    expect(screen.getByText(/Left: 4 × 10 m · Right: 8 × 10 m/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Slide the new wall'), { target: { value: '9' } })
    expect(screen.getByLabelText('Distance of the new wall')).toHaveValue(9)
    fireEvent.click(screen.getByRole('button', { name: 'Across' }))
    expect(screen.getByLabelText('Distance of the new wall')).toHaveValue(5)
    expect(screen.getByText(/Top: 12 × 5 m · Bottom: 12 × 5 m/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Name of the bottom room'), { target: { value: 'Study' } })
    fireEvent.click(screen.getByRole('button', { name: 'Split into two rooms' }))
    expect(store().rooms.map((r) => [r.name, r.height])).toEqual([['Living Room', 5], ['Study', 5], ['Bedroom', 10]])
  })

  it('says why, and keeps the button off, when the wall would be too near an edge or cut through a door', () => {
    store().addDoor(1, 'left', 'bedroom')
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Split in two' }))
    fireEvent.change(screen.getByLabelText('Distance of the new wall'), { target: { value: '0.2' } })
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 1 m/)
    expect(screen.getByRole('button', { name: 'Split into two rooms' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Across' })) // (the door is half way down the left wall: the middle is moved off it)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(Number(screen.getByLabelText('Distance of the new wall').value)).not.toBe(5)
    fireEvent.change(screen.getByLabelText('Distance of the new wall'), { target: { value: '5' } })
    expect(screen.getByRole('alert')).toHaveTextContent(/doorway on the left wall would be cut in two/)
    expect(screen.getByRole('button', { name: 'Split into two rooms' })).toBeDisabled()
  })

  it('says a locked room has to be unlocked first, and has no controls', () => {
    store().setRoomLocked(1, true)
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Split in two' }))
    expect(screen.getByRole('alert')).toHaveTextContent('This room is locked. Unlock it first, then split it.')
    expect(screen.queryByRole('button', { name: 'Split into two rooms' })).not.toBeInTheDocument()
  })

  it('says an L-shaped room cannot be split', () => {
    store().selectRoom(2)
    store().updateRoom(2, { shape: 'L', notchWidth: 3, notchHeight: 3 })
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Split in two' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/L-shaped room/)
  })

  it('can be undone in one step from the top bar\'s undo', () => {
    render(<Sidebar />)
    fireEvent.click(screen.getByRole('button', { name: 'Split in two' }))
    fireEvent.click(screen.getByRole('button', { name: 'Split into two rooms' }))
    expect(store().rooms).toHaveLength(3)
    store().undo()
    expect(store().rooms).toHaveLength(2)
  })
})
